require("dotenv").config();
const express = require("express");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const session = require("express-session");

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());
app.use(session({
  name: "gather.sid",
  secret: process.env.SESSION_SECRET || "change-this-local-demo-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "social_network_db",
  waitForConnections: true, connectionLimit: 10, queueLimit: 0
});
const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const auth = (req,res,next) => req.session.user ? next() : res.status(401).json({error:"Please sign in to continue."});
const publicUser = u => ({user_id:u.user_id,username:u.username,email:u.email,bio:u.bio||"",joined_on:u.joined_on,avatar_color:u.avatar_color||"#dce7dc"});

app.get("/api/health", asyncRoute(async(req,res)=>{
  await pool.query("SELECT 1");
  res.json({status:"ok",database:"connected"});
}));

app.post("/api/auth/register", asyncRoute(async(req,res)=>{
  const username=String(req.body.username||"").trim().toLowerCase();
  const email=String(req.body.email||"").trim().toLowerCase();
  const password=String(req.body.password||"");
  if(!/^[a-z0-9_]{3,30}$/.test(username)) return res.status(400).json({error:"Username must be 3–30 characters (letters, numbers or underscore)."});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({error:"Enter a valid email address."});
  if(password.length<6) return res.status(400).json({error:"Password must contain at least 6 characters."});
  const hash=await bcrypt.hash(password,12);
  try {
    const [result]=await pool.execute("INSERT INTO Users(username,email,password_hash,bio) VALUES(?,?,?,?)",[username,email,hash,String(req.body.bio||"").slice(0,160)]);
    const [rows]=await pool.execute("SELECT * FROM Users WHERE user_id=?",[result.insertId]);
    const account=publicUser(rows[0]); req.session.accounts=req.session.accounts||[]; if(!req.session.accounts.some(a=>a.user_id===account.user_id)) req.session.accounts.push(account); req.session.user=account; res.status(201).json({user:req.session.user,accounts:req.session.accounts});
  } catch(e) {
    if(e.code==="ER_DUP_ENTRY") return res.status(409).json({error:"That username or email is already taken. Please try a different one."});
    throw e;
  }
}));
app.post("/api/auth/login", asyncRoute(async(req,res)=>{
  const identity=String(req.body.identity||"").trim().toLowerCase();
  const [rows]=await pool.execute("SELECT * FROM Users WHERE username=? OR email=? LIMIT 1",[identity,identity]);
  if(!rows.length || !rows[0].password_hash || !(await bcrypt.compare(String(req.body.password||""),rows[0].password_hash)))
    return res.status(401).json({error:"Incorrect username/email or password. Create a new account if this is your first visit."});
  const account=publicUser(rows[0]); req.session.accounts=req.session.accounts||[]; if(!req.session.accounts.some(a=>a.user_id===account.user_id)) req.session.accounts.push(account); req.session.user=account; res.json({user:req.session.user,accounts:req.session.accounts});
}));
app.post("/api/auth/logout",(req,res)=>req.session.destroy(()=>res.json({message:"Signed out"})));
app.get("/api/auth/me",(req,res)=>res.json({user:req.session.user||null,accounts:req.session.accounts||[]}));
app.get("/api/auth/accounts",auth,(req,res)=>res.json({accounts:req.session.accounts||[req.session.user]}));
app.post("/api/auth/switch",auth,asyncRoute(async(req,res)=>{
 const id=Number(req.body.user_id), account=(req.session.accounts||[]).find(a=>a.user_id===id);
 if(!account) return res.status(403).json({error:"Sign in to this account first."});
 const [rows]=await pool.execute("SELECT * FROM Users WHERE user_id=?",[id]);
 if(!rows.length) return res.status(404).json({error:"This account no longer exists."});
 req.session.user=publicUser(rows[0]); res.json({user:req.session.user});
}));
app.delete("/api/auth/account",auth,asyncRoute(async(req,res)=>{
 const password=String(req.body.password||""), id=req.session.user.user_id;
 const [rows]=await pool.execute("SELECT password_hash FROM Users WHERE user_id=?",[id]);
 if(!rows.length) return res.status(404).json({error:"Account not found."});
 if(!rows[0].password_hash || !(await bcrypt.compare(password,rows[0].password_hash))) return res.status(401).json({error:"Password is incorrect. Account was not deleted."});
 await pool.execute("DELETE FROM Users WHERE user_id=?",[id]);
 req.session.accounts=(req.session.accounts||[]).filter(a=>a.user_id!==id);
 if(req.session.accounts.length){const next=req.session.accounts[req.session.accounts.length-1];const [nextRows]=await pool.execute("SELECT * FROM Users WHERE user_id=?",[next.user_id]);if(nextRows.length){req.session.user=publicUser(nextRows[0]);return res.json({deleted:true,user:req.session.user,accounts:req.session.accounts});}}
 req.session.user=null;req.session.accounts=[];res.json({deleted:true,user:null,accounts:[]});
}));

app.get("/api/feed",auth,asyncRoute(async(req,res)=>{
 const [rows]=await pool.execute(`
 SELECT p.post_id,p.user_id,u.username,u.bio,u.avatar_color,p.caption,p.created_at,
 COUNT(DISTINCT pl.user_id) AS like_count,COUNT(DISTINCT c.comment_id) AS comment_count,
 MAX(pl2.user_id IS NOT NULL) AS liked_by_me
 FROM Post p JOIN Users u ON u.user_id=p.user_id
 LEFT JOIN PostLike pl ON pl.post_id=p.post_id
 LEFT JOIN Comment c ON c.post_id=p.post_id
 LEFT JOIN PostLike pl2 ON pl2.post_id=p.post_id AND pl2.user_id=?
 WHERE p.user_id=? OR p.user_id IN(SELECT following_id FROM Follow WHERE follower_id=?)
 GROUP BY p.post_id,p.user_id,u.username,u.bio,u.avatar_color,p.caption,p.created_at
 ORDER BY p.created_at DESC LIMIT 50`,[req.session.user.user_id,req.session.user.user_id,req.session.user.user_id]);
 res.json(rows);
}));
app.post("/api/posts",auth,asyncRoute(async(req,res)=>{
 const caption=String(req.body.caption||"").trim();
 if(!caption||caption.length>500) return res.status(400).json({error:"Write a caption of up to 500 characters."});
 const [r]=await pool.execute("INSERT INTO Post(user_id,caption) VALUES(?,?)",[req.session.user.user_id,caption]);
 res.status(201).json({post_id:r.insertId,message:"Post published"});
}));
app.post("/api/posts/:id/like",auth,asyncRoute(async(req,res)=>{
 const postId=Number(req.params.id), userId=req.session.user.user_id;
 const [posts]=await pool.execute("SELECT user_id FROM Post WHERE post_id=?",[postId]);
 if(!posts.length) return res.status(404).json({error:"Post not found."});
 const [existing]=await pool.execute("SELECT 1 FROM PostLike WHERE user_id=? AND post_id=?",[userId,postId]);
 if(existing.length) await pool.execute("DELETE FROM PostLike WHERE user_id=? AND post_id=?",[userId,postId]);
 else {
  await pool.execute("INSERT INTO PostLike(user_id,post_id) VALUES(?,?)",[userId,postId]);
  if(posts[0].user_id!==userId) await pool.execute("INSERT INTO Notification(recipient_id,actor_id,notification_type,post_id) VALUES(?,?, 'like',?)",[posts[0].user_id,userId,postId]);
 }
 res.json({liked:!existing.length});
}));
app.get("/api/posts/:id/comments",auth,asyncRoute(async(req,res)=>{
 const [rows]=await pool.execute("SELECT c.comment_id,c.comment_text,c.created_at,u.user_id,u.username,u.avatar_color FROM Comment c JOIN Users u ON u.user_id=c.user_id WHERE c.post_id=? ORDER BY c.created_at ASC",[Number(req.params.id)]);
 res.json(rows);
}));
app.post("/api/posts/:id/comments",auth,asyncRoute(async(req,res)=>{
 const postId=Number(req.params.id), text=String(req.body.comment||"").trim(), userId=req.session.user.user_id;
 if(!text||text.length>300) return res.status(400).json({error:"Comment must be 1–300 characters."});
 const [posts]=await pool.execute("SELECT user_id FROM Post WHERE post_id=?",[postId]);
 if(!posts.length) return res.status(404).json({error:"Post not found."});
 const [r]=await pool.execute("INSERT INTO Comment(post_id,user_id,comment_text) VALUES(?,?,?)",[postId,userId,text]);
 if(posts[0].user_id!==userId) await pool.execute("INSERT INTO Notification(recipient_id,actor_id,notification_type,post_id) VALUES(?,?, 'comment',?)",[posts[0].user_id,userId,postId]);
 res.status(201).json({comment_id:r.insertId,message:"Comment added"});
}));
app.get("/api/users/search",auth,asyncRoute(async(req,res)=>{
 const term="%"+String(req.query.q||"").trim()+"%";
 const [rows]=await pool.execute("SELECT u.user_id,u.username,u.bio,u.avatar_color,EXISTS(SELECT 1 FROM Follow f WHERE f.follower_id=? AND f.following_id=u.user_id) AS following FROM Users u WHERE u.username LIKE ? AND u.user_id<>? ORDER BY u.username LIMIT 20",[req.session.user.user_id,term,req.session.user.user_id]);
 res.json(rows);
}));
app.get("/api/users/:id",auth,asyncRoute(async(req,res)=>{
 const id=Number(req.params.id);
 const [rows]=await pool.execute(`SELECT u.user_id,u.username,u.bio,u.avatar_color,u.joined_on,
 (SELECT COUNT(*) FROM Follow WHERE following_id=u.user_id) AS follower_count,
 (SELECT COUNT(*) FROM Follow WHERE follower_id=u.user_id) AS following_count,
 (SELECT COUNT(*) FROM Post WHERE user_id=u.user_id) AS post_count,
 EXISTS(SELECT 1 FROM Follow WHERE follower_id=? AND following_id=u.user_id) AS following
 FROM Users u WHERE u.user_id=?`,[req.session.user.user_id,id]);
 if(!rows.length) return res.status(404).json({error:"Profile not found."});
 res.json(rows[0]);
}));
app.get("/api/users/:id/posts",auth,asyncRoute(async(req,res)=>{
 const [rows]=await pool.execute(`SELECT p.post_id,p.user_id,u.username,u.avatar_color,p.caption,p.created_at,
 (SELECT COUNT(*) FROM PostLike WHERE post_id=p.post_id) AS like_count,
 (SELECT COUNT(*) FROM Comment WHERE post_id=p.post_id) AS comment_count,
 EXISTS(SELECT 1 FROM PostLike WHERE post_id=p.post_id AND user_id=?) AS liked_by_me
 FROM Post p JOIN Users u ON u.user_id=p.user_id WHERE p.user_id=? ORDER BY p.created_at DESC`,[req.session.user.user_id,Number(req.params.id)]);
 res.json(rows);
}));
app.post("/api/users/:id/follow",auth,asyncRoute(async(req,res)=>{
 const target=Number(req.params.id), me=req.session.user.user_id;
 if(target===me) return res.status(400).json({error:"You cannot follow yourself."});
 const [exists]=await pool.execute("SELECT 1 FROM Users WHERE user_id=?",[target]);
 if(!exists.length) return res.status(404).json({error:"User not found."});
 const [f]=await pool.execute("SELECT 1 FROM Follow WHERE follower_id=? AND following_id=?",[me,target]);
 if(f.length) await pool.execute("DELETE FROM Follow WHERE follower_id=? AND following_id=?",[me,target]);
 else {
  await pool.execute("INSERT INTO Follow(follower_id,following_id) VALUES(?,?)",[me,target]);
  await pool.execute("INSERT INTO Notification(recipient_id,actor_id,notification_type) VALUES(?,?,'follow')",[target,me]);
 }
 res.json({following:!f.length});
}));
app.get("/api/notifications",auth,asyncRoute(async(req,res)=>{
 const [rows]=await pool.execute(`SELECT n.notification_id,n.notification_type,n.created_at,n.is_read,u.username,p.post_id
 FROM Notification n JOIN Users u ON u.user_id=n.actor_id LEFT JOIN Post p ON p.post_id=n.post_id
 WHERE n.recipient_id=? ORDER BY n.created_at DESC LIMIT 30`,[req.session.user.user_id]);
 res.json(rows);
}));
app.post("/api/notifications/read",auth,asyncRoute(async(req,res)=>{
 await pool.execute("UPDATE Notification SET is_read=TRUE WHERE recipient_id=?",[req.session.user.user_id]);
 res.json({message:"Notifications marked as read"});
}));
app.get("/api/engagement",auth,asyncRoute(async(req,res)=>{
 const [rows]=await pool.query("SELECT v.post_id,v.user_id,u.username,v.caption,v.like_count FROM vw_post_engagement v JOIN Users u ON u.user_id=v.user_id ORDER BY v.like_count DESC LIMIT 10");
 res.json(rows);
}));
app.use((err,req,res,next)=>{
 console.error(err);
 if(err.code==="ER_NO_SUCH_TABLE") return res.status(500).json({error:"Run database/07_dynamic_features.sql in MySQL Workbench first."});
 res.status(500).json({error:"Something went wrong. Check the server terminal."});
});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`Gather is running at http://localhost:${PORT}`));
