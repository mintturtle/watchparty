CREATE TABLE custom_avatars (
  id text PRIMARY KEY,
  image bytea NOT NULL CHECK (octet_length(image) BETWEEN 1 AND 49152)
);
