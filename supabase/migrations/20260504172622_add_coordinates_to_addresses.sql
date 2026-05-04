
/*
  # Add coordinates to addresses table

  Adds latitude and longitude columns to the addresses table
  so addresses can be displayed on a map.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'addresses' AND column_name = 'latitude'
  ) THEN
    ALTER TABLE addresses ADD COLUMN latitude double precision;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'addresses' AND column_name = 'longitude'
  ) THEN
    ALTER TABLE addresses ADD COLUMN longitude double precision;
  END IF;
END $$;
