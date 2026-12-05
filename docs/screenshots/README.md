These images are linked from the main README. Generate them all in one go from the real app:

```powershell
# API running with seeded data, dashboard running, then:
cd dashboard
npx playwright install chromium            # once
$env:SHOT_EMAIL="admin@example.com"        # the admin created by `npm run seed`
$env:SHOT_PASSWORD="your-password"
npm run screenshots
```

Expected files (exact names):

login.png, overview-light.png, overview-dark.png, products.png, products-dark.png, product-form.png,
reports.png, company-codes.png, country-codes.png, donations.png, overview-mobile.png, products-mobile.png, swagger.png

Tips: run the seed first so the charts and tables have data; open each image once and make sure no real secret or personal e-mail is visible.
