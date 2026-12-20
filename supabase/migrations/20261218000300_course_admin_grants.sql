-- The baseline grants course columns individually; permit server-validated admin writes to new metadata.
grant insert(category_id,publication_status,thumbnail_url,level,skills,assessment_required,passing_percent),
 update(category_id,publication_status,thumbnail_url,level,skills,assessment_required,passing_percent)
on ezra_demo.courses to ezra_checkout;
