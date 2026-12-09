-- =====================================================================
-- The 8 built-in ATS templates (production data, not demo data).
-- All are single-column, text-only, no tables/graphics/images.
-- `config` drives rendering in the app and in PDF/DOCX export.
-- =====================================================================
insert into public.resume_templates
  (slug, category, name_ar, name_en, description_ar, description_en, config, sort_order)
values
  ('administrative', 'administrative', 'إداري', 'Administrative',
   'قالب منظم يبرز المهارات التنظيمية والتنسيق الإداري.',
   'A tidy layout that highlights organisational and coordination skills.',
   '{"accent":"#0f1f3d","headingStyle":"underline","density":"normal","sectionOrder":["summary","experience","skills","education","certifications","languages","projects"]}', 1),
  ('accounting', 'accounting', 'محاسبي', 'Accounting',
   'يقدّم الشهادات المهنية والأنظمة المحاسبية في موضع بارز.',
   'Puts professional certifications and accounting systems up front.',
   '{"accent":"#1e3a5f","headingStyle":"caps","density":"normal","sectionOrder":["summary","experience","certifications","skills","education","languages","projects"]}', 2),
  ('human-resources', 'human_resources', 'موارد بشرية', 'Human Resources',
   'يركّز على الإنجازات في التوظيف وتطوير الموظفين.',
   'Focuses on achievements in recruitment and people development.',
   '{"accent":"#1f5ad6","headingStyle":"underline","density":"normal","sectionOrder":["summary","experience","skills","certifications","education","languages","projects"]}', 3),
  ('fresh-graduate', 'fresh_graduate', 'حديثو التخرج', 'Fresh Graduate',
   'يقدّم التعليم والمشاريع والتدريب على الخبرات.',
   'Leads with education, projects and internships.',
   '{"accent":"#2f6fed","headingStyle":"bar","density":"relaxed","sectionOrder":["summary","education","projects","skills","experience","certifications","languages"]}', 4),
  ('technical', 'technical', 'تقني', 'Technical',
   'يبرز المهارات التقنية والمشاريع والأدوات.',
   'Highlights technical skills, projects and tools.',
   '{"accent":"#172b52","headingStyle":"caps","density":"compact","sectionOrder":["summary","skills","experience","projects","education","certifications","languages"]}', 5),
  ('general-professional', 'general_professional', 'احترافي عام', 'General Professional',
   'قالب متوازن مناسب لمعظم الوظائف.',
   'A balanced layout that suits most roles.',
   '{"accent":"#0f1f3d","headingStyle":"bar","density":"normal","sectionOrder":["summary","experience","education","skills","certifications","languages","projects"]}', 6),
  ('academic', 'academic', 'أكاديمي', 'Academic',
   'للتعليم والبحث العلمي: المؤهلات والأبحاث أولاً.',
   'For teaching and research roles: qualifications and research first.',
   '{"accent":"#22396a","headingStyle":"underline","density":"relaxed","sectionOrder":["summary","education","experience","projects","certifications","languages","skills"]}', 7),
  ('multi-experience', 'multi_experience', 'خبرات متعددة', 'Extensive Experience',
   'لأصحاب الخبرات الطويلة: مضغوط ويبرز التدرّج الوظيفي.',
   'For long careers: compact, showing career progression.',
   '{"accent":"#0a1628","headingStyle":"caps","density":"compact","sectionOrder":["summary","experience","skills","education","certifications","languages","projects"]}', 8)
on conflict (slug) do nothing;
