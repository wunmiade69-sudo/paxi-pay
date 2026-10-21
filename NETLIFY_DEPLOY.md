# PAXI Netlify deployment

This release is a prebuilt static web application.

Netlify publish directory: `site`
Build command: the configured command only emits a release marker; it does not rebuild the application.

Do not change the publish directory to `dist`. The `site/` directory is intentionally committed so Netlify does not depend on an ignored/generated `dist/` directory.

The mobile Android/iOS projects and Supabase source are retained in the repository, but only `site/` is published by Netlify.
