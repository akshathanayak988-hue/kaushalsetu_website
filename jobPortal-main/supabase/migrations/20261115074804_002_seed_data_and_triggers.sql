/*
# Create user profile trigger and seed public data

## Overview
1. Creates a trigger function that automatically inserts a row into `profiles` when a new user signs up via Supabase Auth.
2. Seeds the `skills` table with 15 skills relevant to the Indian job market.
3. Seeds the `schemes` table with 5 government schemes.
4. Seeds the `courses` table with 8 sample courses.

## Security
- The trigger function runs as SECURITY DEFINER so it can insert into profiles even though the calling user is anon/authenticated.
- EXECUTE is revoked from PUBLIC/anon and granted to authenticated only.

## Notes
- The trigger fires AFTER INSERT on auth.users
- Seed data uses Indian city/district names and relevant skills
*/

-- ============================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'phone'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;

-- ============================================================
-- SEED SKILLS
-- ============================================================
INSERT INTO skills (name, category, demand_level) VALUES
  ('Tailoring', 'Textile', 'high'),
  ('Electrician', 'Technical', 'very_high'),
  ('Plumbing', 'Technical', 'high'),
  ('Carpentry', 'Technical', 'medium'),
  ('Welding', 'Technical', 'high'),
  ('Computer Basics', 'IT', 'very_high'),
  ('Data Entry', 'IT', 'high'),
  ('Tally Accounting', 'Finance', 'high'),
  ('Beauty & Wellness', 'Service', 'high'),
  ('Mobile Repair', 'Technical', 'medium'),
  ('Driving (LMV)', 'Transport', 'high'),
  ('Cooking & Bakery', 'Hospitality', 'medium'),
  ('Spoken English', 'Language', 'very_high'),
  ('Solar Panel Installation', 'Green Energy', 'high'),
  ('Organic Farming', 'Agriculture', 'medium')
ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- SEED SCHEMES
-- ============================================================
INSERT INTO schemes (name, description, eligibility, benefits, documents_required, apply_link, state, category) VALUES
  ('PMKVY - Skill India', 'Pradhan Mantri Kaushal Vikas Yojana provides free short-term skill training to youth.', 'Indian nationals aged 15-45 with Aadhaar', 'Free training, certification, and stipend up to Rs 8,000', ARRAY['Aadhaar Card','Bank Passbook','Passport Photo','10th Certificate'], 'https://www.pmkvyofficial.org', 'All States', 'Skill Training'),
  ('Mudra Yojana', 'Pradhan Mantri Mudra Yojana provides loans up to Rs 10 lakh for small businesses.', 'Any Indian citizen with a business plan for non-farm income activity', 'Loans up to Rs 10 lakh at low interest rates', ARRAY['Aadhaar Card','PAN Card','Business Plan','Bank Statement'], 'https://www.mudra.org.in', 'All States', 'Entrepreneurship'),
  ('DDU-GKY', 'Deen Dayal Upadhyaya Grameen Kaushalya Yojana for rural youth skill training and placement.', 'Rural youth aged 15-35 from BPL families', 'Free residential training, placement support, and post-placement support', ARRAY['Aadhaar Card','BPL Card','Village Certificate','Photo'], 'https://www.ddugky.gov.in', 'All States', 'Rural Development'),
  ('NULM - Urban Livelihoods', 'National Urban Livelihoods Mission for skill training of urban poor.', 'Urban poor aged 18-35', 'Free training and placement assistance with stipend', ARRAY['Aadhaar Card','Urban BPL Certificate','Photo'], 'https://nulm.gov.in', 'All States', 'Urban Livelihoods'),
  ('Startup India Seed Fund', 'Financial assistance up to Rs 50 lakh for proof of concept, prototype development, and product trials.', 'Startups recognized by DPIIT, less than 2 years old', 'Seed fund up to Rs 50 lakh', ARRAY['DPIIT Recognition Certificate','PAN Card','Pitch Deck','Bank Statement'], 'https://seedfund.startupindia.gov.in', 'All States', 'Entrepreneurship')
ON CONFLICT DO NOTHING;

-- ============================================================
-- SEED COURSES (no trainer assigned — public courses)
-- ============================================================
INSERT INTO courses (title, description, category, skills_taught, institute, mode, duration, fee, city, district, start_date, seats, is_government_scheme, certificate_provided) VALUES
  ('Basic Computer Course', 'Learn fundamentals of computers including MS Office, internet browsing, and email.', 'IT', ARRAY['Computer Basics','Data Entry'], 'Moodbidri Computer Training Centre', 'offline', '3 months', 2500, 'Moodbidri', 'Dakshina Kannada', '2027-02-01', 30, true, true),
  ('Electrician Training Program', 'Comprehensive electrical wiring, repair, and maintenance training with hands-on practice.', 'Technical', ARRAY['Electrician'], 'Moodbidri Technical Training Institute', 'offline', '6 months', 5000, 'Moodbidri', 'Dakshina Kannada', '2027-02-15', 25, true, true),
  ('Tailoring & Fashion Design', 'Learn stitching, pattern making, and basic fashion design for employment or self-employment.', 'Textile', ARRAY['Tailoring'], 'Moodbidri Women Skill Centre', 'offline', '4 months', 1500, 'Moodbidri', 'Dakshina Kannada', '2027-02-10', 40, true, true),
  ('Tally Prime with GST', 'Master Tally Prime accounting software with GST filing and return preparation.', 'Finance', ARRAY['Tally Accounting','Computer Basics'], 'Moodbidri Accounting Academy', 'online', '2 months', 3500, 'Moodbidri', 'Dakshina Kannada', '2027-02-05', 50, false, true),
  ('Spoken English & Communication', 'Improve your English speaking, pronunciation, and interview skills.', 'Language', ARRAY['Spoken English'], 'Moodbidri Language Institute', 'online', '3 months', 2000, 'Moodbidri', 'Dakshina Kannada', '2027-02-20', 60, false, true),
  ('Welding Technology Course', 'ARC, MIG, and TIG welding techniques with safety training and certification.', 'Technical', ARRAY['Welding'], 'Moodbidri Technical Training Institute', 'offline', '5 months', 4500, 'Moodbidri', 'Dakshina Kannada', '2027-03-06', 20, true, true),
  ('Solar Panel Installation', 'Learn installation, maintenance, and troubleshooting of solar panels.', 'Green Energy', ARRAY['Solar Panel Installation','Electrician'], 'Dakshina Kannada Green Energy Academy', 'offline', '2 months', 3000, 'Moodbidri', 'Dakshina Kannada', '2027-02-15', 25, true, true),
  ('Beauty & Wellness Course', 'Comprehensive beauty therapy, hair styling, and wellness training.', 'Service', ARRAY['Beauty & Wellness'], 'Moodbidri Beauty and Wellness Institute', 'offline', '4 months', 4000, 'Moodbidri', 'Dakshina Kannada', '2027-02-12', 30, true, true)
ON CONFLICT DO NOTHING;
