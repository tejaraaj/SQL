USE social_network_db;

ALTER TABLE Users
  ADD COLUMN password_hash VARCHAR(255) NULL,
  ADD COLUMN bio VARCHAR(160) NOT NULL DEFAULT '',
  ADD COLUMN avatar_color VARCHAR(20) NOT NULL DEFAULT '#dce7dc';

CREATE TABLE IF NOT EXISTS Comment (
  comment_id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  user_id INT NOT NULL,
  comment_text VARCHAR(300) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES Post(post_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Notification (
  notification_id INT AUTO_INCREMENT PRIMARY KEY,
  recipient_id INT NOT NULL,
  actor_id INT NOT NULL,
  notification_type ENUM('like','comment','follow') NOT NULL,
  post_id INT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (recipient_id) REFERENCES Users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (actor_id) REFERENCES Users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (post_id) REFERENCES Post(post_id) ON DELETE CASCADE
);

CREATE INDEX idx_comment_post ON Comment(post_id, created_at);
CREATE INDEX idx_notification_recipient ON Notification(recipient_id, is_read, created_at);

UPDATE Users SET bio='Sharing little moments and big ideas.' WHERE username='raksha';
UPDATE Users SET bio='Finding beauty in everyday things.' WHERE username='ananya';
UPDATE Users SET bio='Books, coffee and slow mornings.' WHERE username='meera';
UPDATE Users SET bio='Creating memories, one day at a time.' WHERE username='kavya';
