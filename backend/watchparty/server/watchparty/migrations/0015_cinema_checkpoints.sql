CREATE TABLE cinema_checkpoints (
  room_id uuid PRIMARY KEY REFERENCES rooms(id) ON DELETE CASCADE,
  state jsonb NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
