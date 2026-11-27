CREATE TABLE IF NOT EXISTS mission_quiz_participants (
  experiment_scope text NOT NULL,
  participant_id uuid NOT NULL,
  variant text NOT NULL CHECK (variant IN ('at_the_sign', 'before_mission')),
  first_reached boolean NOT NULL DEFAULT false,
  first_stopped boolean,
  second_reached boolean NOT NULL DEFAULT false,
  second_stopped boolean,
  PRIMARY KEY (experiment_scope, participant_id),
  CHECK (first_stopped IS NULL OR first_reached),
  CHECK (second_stopped IS NULL OR second_reached)
);
