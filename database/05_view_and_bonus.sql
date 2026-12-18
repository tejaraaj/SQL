USE social_network_db;

CREATE OR REPLACE VIEW vw_post_engagement AS
SELECT p.post_id, p.user_id, p.caption, COUNT(pl.user_id) AS like_count
FROM Post p LEFT JOIN PostLike pl ON p.post_id = pl.post_id
GROUP BY p.post_id, p.user_id, p.caption;

SELECT * FROM vw_post_engagement ORDER BY like_count DESC;

-- Bonus: Rank each user's posts by likes
SELECT user_id, post_id, caption, like_count,
       RANK() OVER (PARTITION BY user_id ORDER BY like_count DESC) AS post_rank
FROM vw_post_engagement
ORDER BY user_id, post_rank;
