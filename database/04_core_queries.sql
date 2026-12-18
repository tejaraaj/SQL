USE social_network_db;

-- 1. Latest five posts by a user
SELECT * FROM Post WHERE user_id = 1 ORDER BY created_at DESC LIMIT 5;

-- 2. Number of likes per post
SELECT p.post_id, p.caption, COUNT(pl.user_id) AS like_count
FROM Post p LEFT JOIN PostLike pl ON p.post_id = pl.post_id
GROUP BY p.post_id, p.caption ORDER BY like_count DESC;

-- 3. Users with more than three followers
SELECT u.user_id, u.username, COUNT(f.follower_id) AS follower_count
FROM Users u JOIN Follow f ON u.user_id = f.following_id
GROUP BY u.user_id, u.username
HAVING COUNT(f.follower_id) > 3;

-- 4. Feed for user 1 from people they follow
SELECT u.username, p.post_id, p.caption, p.created_at
FROM Follow f
JOIN Post p ON p.user_id = f.following_id
JOIN Users u ON u.user_id = p.user_id
WHERE f.follower_id = 1
ORDER BY p.created_at DESC;

-- 5. Posts with zero likes
SELECT p.post_id, p.caption
FROM Post p LEFT JOIN PostLike pl ON p.post_id = pl.post_id
WHERE pl.post_id IS NULL;

-- 6. Users who have never posted
SELECT u.user_id, u.username FROM Users u
WHERE NOT EXISTS (SELECT 1 FROM Post p WHERE p.user_id = u.user_id);

-- 7. Posts with above-average likes (average includes zero-like posts)
SELECT x.post_id, x.caption, x.like_count
FROM (
  SELECT p.post_id, p.caption, COUNT(pl.user_id) AS like_count
  FROM Post p LEFT JOIN PostLike pl ON p.post_id = pl.post_id
  GROUP BY p.post_id, p.caption
) AS x
WHERE x.like_count > (
  SELECT AVG(y.like_count) FROM (
    SELECT p2.post_id, COUNT(pl2.user_id) AS like_count
    FROM Post p2 LEFT JOIN PostLike pl2 ON p2.post_id = pl2.post_id
    GROUP BY p2.post_id
  ) AS y
);

-- 8. Users user 1 follows who do not follow user 1 back
SELECT u.user_id, u.username
FROM Users u
WHERE u.user_id IN (SELECT following_id FROM Follow WHERE follower_id = 1)
AND u.user_id NOT IN (SELECT follower_id FROM Follow WHERE following_id = 1);

-- 9. Delete post and verify cascade; rollback preserves sample data
START TRANSACTION;
SELECT COUNT(*) AS likes_before FROM PostLike WHERE post_id = 12;
DELETE FROM Post WHERE post_id = 12;
SELECT COUNT(*) AS likes_after FROM PostLike WHERE post_id = 12;
ROLLBACK;

-- 10. Create and query post engagement view
CREATE OR REPLACE VIEW vw_post_engagement AS
SELECT p.post_id, p.user_id, p.caption, COUNT(pl.user_id) AS like_count
FROM Post p LEFT JOIN PostLike pl ON p.post_id = pl.post_id
GROUP BY p.post_id, p.user_id, p.caption;
SELECT * FROM vw_post_engagement ORDER BY like_count DESC;
