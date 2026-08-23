-- Catalog-only seed: no admissions facts are asserted until official sources are researched.
insert into public.colleges (id, name, country, city, website_url, normalized_name) values
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000001','Delft University of Technology','Netherlands','Delft','https://www.tudelft.nl','delft university of technology'),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000002','University of Waterloo','Canada','Waterloo','https://uwaterloo.ca','university of waterloo'),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000003','Georgia Institute of Technology','United States','Atlanta','https://www.gatech.edu','georgia institute of technology'),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000004','Imperial College London','United Kingdom','London','https://www.imperial.ac.uk','imperial college london'),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000005','University of Amsterdam','Netherlands','Amsterdam','https://www.uva.nl','university of amsterdam'),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000006','University of Toronto','Canada','Toronto','https://www.utoronto.ca','university of toronto')
on conflict (normalized_name, country) do nothing;

insert into public.programs (college_id, name, degree_level, tags) values
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000001','Computer Science and Engineering','undergraduate',array['computer_science','english']),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000002','Computer Science','undergraduate',array['computer_science','english']),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000003','Computer Science','undergraduate',array['computer_science','english']),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000004','Computing','undergraduate',array['computer_science','english']),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000005','Computer Science','undergraduate',array['computer_science','english']),
  ('d606adbd-4bb1-4dcf-af7f-6f8a91000006','Computer Science','undergraduate',array['computer_science','english'])
on conflict (college_id, name, degree_level) do nothing;
