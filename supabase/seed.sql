-- Fictional sample data. WARNING: wipes existing data first.
truncate issue_history, issues, websites, developers restart identity cascade;

insert into developers (id, name, email) values
  ('00000000-0000-4000-8000-0000000000d1', 'Elira Dano',     'elira.dano@devteam.example'),
  ('00000000-0000-4000-8000-0000000000d2', 'Marco Bellini',  'marco.bellini@devteam.example'),
  ('00000000-0000-4000-8000-0000000000d3', 'Sara Kim',       'sara.kim@devteam.example'),
  ('00000000-0000-4000-8000-0000000000d4', 'Tomas Novak',    'tomas.novak@devteam.example'),
  ('00000000-0000-4000-8000-0000000000d5', 'Lena Hoffmann',  'lena.hoffmann@devteam.example');

insert into websites (id, name, base_url) values
  ('00000000-0000-4000-8000-0000000000a1', 'W3C BAD',        'https://www.w3.org/WAI/demos/bad/before/home.html'),
  ('00000000-0000-4000-8000-0000000000a2', 'User Inyerface', 'https://userinyerface.com/'),
  ('00000000-0000-4000-8000-0000000000a3', 'Bad UI gallery', 'https://goulartnogueira.github.io/BadUI/'),
  ('00000000-0000-4000-8000-0000000000a4', 'CandyMapper',    'https://www.candymapper.net/');

-- Issues (all start as open; the trigger logs "created"/"assigned")
insert into issues (website_id, title, page_url, category, severity, description,
                    steps_to_reproduce, expected_result, actual_result, assignee_id, created_at) values
 ('00000000-0000-4000-8000-0000000000a1', 'Checkout button overlaps footer on mobile',
  'https://shop.northwind.example/checkout', 'responsiveness', 'high',
  'At 375px the Pay now button sits on top of the footer links.',
  E'1. Open checkout on a 375px screen\n2. Scroll to bottom', 'Button sits above the footer', 'Button overlaps footer links',
  '00000000-0000-4000-8000-0000000000d1', now() - interval '3 days'),
 ('00000000-0000-4000-8000-0000000000a1', 'Product images load slowly on category page',
  'https://shop.northwind.example/category/shoes', 'performance', 'medium',
  'Images are full-size originals (~3 MB each).', E'1. Open category page\n2. Watch images load',
  'Images load within 2s', 'Images take 8s+ on 4G', '00000000-0000-4000-8000-0000000000d2', now() - interval '2 days'),
 ('00000000-0000-4000-8000-0000000000a1', 'Search returns no results for lowercase queries',
  'https://shop.northwind.example/search?q=shirt', 'functionality', 'critical',
  'Search is case-sensitive.', E'1. Search "shirt"\n2. Search "Shirt"', 'Same results for both', 'Lowercase returns nothing',
  null, now() - interval '4 days'),
 ('00000000-0000-4000-8000-0000000000a1', 'Missing alt text on homepage banner',
  'https://shop.northwind.example/', 'accessibility', 'low',
  'Hero image has empty alt attribute.', null, 'Descriptive alt text', 'alt=""',
  '00000000-0000-4000-8000-0000000000d3', now() - interval '6 days'),
 ('00000000-0000-4000-8000-0000000000a2', 'Booking form accepts past dates',
  'https://www.bluebird-travel.example/book', 'functionality', 'high',
  'Departure date can be set to yesterday.', E'1. Open booking\n2. Pick yesterday\n3. Submit',
  'Validation error', 'Booking proceeds', '00000000-0000-4000-8000-0000000000d1', now() - interval '3 days'),
 ('00000000-0000-4000-8000-0000000000a2', 'Page title duplicated on all destination pages',
  'https://www.bluebird-travel.example/destinations/rome', 'seo', 'medium',
  'Every destination page has the title "Bluebird Travel".', null, 'Unique title per destination', 'Same title everywhere',
  null, now() - interval '1 day'),
 ('00000000-0000-4000-8000-0000000000a2', 'Date picker not keyboard accessible',
  'https://www.bluebird-travel.example/book', 'accessibility', 'high',
  'Cannot open or move through the date picker with the keyboard.', E'1. Tab to date field\n2. Press Enter / arrows',
  'Picker opens and arrows move days', 'Nothing happens', '00000000-0000-4000-8000-0000000000d4', now() - interval '5 days'),
 ('00000000-0000-4000-8000-0000000000a2', 'Footer links misaligned on tablet',
  'https://www.bluebird-travel.example/', 'ui_ux', 'low',
  'Footer columns wrap unevenly at 768px.', null, 'Even 2-column grid', 'Third column drops alone',
  '00000000-0000-4000-8000-0000000000d5', now() - interval '7 days'),
 ('00000000-0000-4000-8000-0000000000a3', 'Login error message shows raw server code',
  'https://library.citygov.example/login', 'ui_ux', 'medium',
  'Wrong password shows "ERR_AUTH_401".', E'1. Enter wrong password\n2. Submit',
  'Friendly message', 'Raw error code', '00000000-0000-4000-8000-0000000000d2', now() - interval '2 days'),
 ('00000000-0000-4000-8000-0000000000a3', 'Catalogue search times out on long queries',
  'https://library.citygov.example/catalogue', 'performance', 'critical',
  'Queries longer than ~40 characters time out after 30s.', E'1. Search a long book title',
  'Results in under 3s', 'Timeout error', '00000000-0000-4000-8000-0000000000d3', now() - interval '5 days'),
 ('00000000-0000-4000-8000-0000000000a3', 'Opening hours page missing meta description',
  'https://library.citygov.example/hours', 'seo', 'low',
  'No meta description tag.', null, 'Meta description present', 'Missing', null, now() - interval '1 day'),
 ('00000000-0000-4000-8000-0000000000a3', 'Renew loan button does nothing',
  'https://library.citygov.example/account/loans', 'functionality', 'high',
  'Clicking Renew has no effect and no message.', E'1. Log in\n2. Open loans\n3. Click Renew',
  'Loan renewed with confirmation', 'No response', '00000000-0000-4000-8000-0000000000d4', now() - interval '8 days');

-- Make "created"/"assigned" history match the backdated created_at
update issue_history h set created_at = i.created_at
  from issues i where h.issue_id = i.id;

-- Walk some issues through the workflow (writes realistic history)
select change_issue_status(id, 'open', 'in_progress', 'Elira Dano', null)
  from issues where title = 'Checkout button overlaps footer on mobile';

select change_issue_status(id, 'open', 'in_progress', 'Marco Bellini', null)
  from issues where title = 'Product images load slowly on category page';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Marco Bellini', 'Added responsive image sizes')
  from issues where title = 'Product images load slowly on category page';

select change_issue_status(id, 'open', 'in_progress', 'Sara Kim', null)
  from issues where title = 'Missing alt text on homepage banner';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Sara Kim', 'Added alt text')
  from issues where title = 'Missing alt text on homepage banner';
select change_issue_status(id, 'ready_for_retest', 'closed', 'QA Tester', 'Verified with screen reader')
  from issues where title = 'Missing alt text on homepage banner';

select change_issue_status(id, 'open', 'in_progress', 'Tomas Novak', null)
  from issues where title = 'Date picker not keyboard accessible';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Tomas Novak', 'Arrow keys now supported')
  from issues where title = 'Date picker not keyboard accessible';

-- Closed then reopened
select change_issue_status(id, 'open', 'in_progress', 'Lena Hoffmann', null)
  from issues where title = 'Footer links misaligned on tablet';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Lena Hoffmann', 'Fixed grid')
  from issues where title = 'Footer links misaligned on tablet';
select change_issue_status(id, 'ready_for_retest', 'closed', 'QA Tester', null)
  from issues where title = 'Footer links misaligned on tablet';
select change_issue_status(id, 'closed', 'open', 'QA Tester', 'Broken again at 800px width')
  from issues where title = 'Footer links misaligned on tablet';

select change_issue_status(id, 'open', 'in_progress', 'Marco Bellini', null)
  from issues where title = 'Login error message shows raw server code';

-- Retest failed
select change_issue_status(id, 'open', 'in_progress', 'Sara Kim', null)
  from issues where title = 'Catalogue search times out on long queries';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Sara Kim', 'Added index')
  from issues where title = 'Catalogue search times out on long queries';
select change_issue_status(id, 'ready_for_retest', 'in_progress', 'QA Tester', 'Still times out at 60 chars')
  from issues where title = 'Catalogue search times out on long queries';

select change_issue_status(id, 'open', 'in_progress', 'Tomas Novak', null)
  from issues where title = 'Renew loan button does nothing';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Tomas Novak', 'Fixed click handler')
  from issues where title = 'Renew loan button does nothing';
select change_issue_status(id, 'ready_for_retest', 'closed', 'QA Tester', null)
  from issues where title = 'Renew loan button does nothing';
