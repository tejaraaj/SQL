USE social_network_db;

-- Verify ON DELETE CASCADE safely. ROLLBACK restores the sample post and likes.
START TRANSACTION;
SELECT post_id FROM Post WHERE post_id = 12;
SELECT COUNT(*) AS likes_before FROM PostLike WHERE post_id = 12;
DELETE FROM Post WHERE post_id = 12;
SELECT COUNT(*) AS likes_after FROM PostLike WHERE post_id = 12;
ROLLBACK;

SELECT post_id FROM Post WHERE post_id = 12;
SELECT COUNT(*) AS likes_restored FROM PostLike WHERE post_id = 12;
