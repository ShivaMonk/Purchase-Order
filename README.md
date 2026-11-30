# SupplyFlow V2 — Global Waves Limited

A redesigned static web client and Supabase backend schema. No sample records. All data is fetched from PostgreSQL, with authenticated row-level access controls. Staff (importer and employee) have the same operational permissions in this version; supplier accounts see their own company's records only. Suppliers can submit quotation details and workflow updates, not change amounts or create orders. Records are intentionally not deletable from the client. PO/RFQ line items are free-text details, not normalized item tables. Payments record amounts and status only, not bank transactions. Messages are refreshed manually inside the record; alert counts and record lists subscribe to changes. No email/push alerts. Dashboard payment card counts records, not mixed currency totals.

## Installation
1. Create a fresh Supabase project. In Authentication settings disable public signup. Use Authentication > Users to create confirmed accounts. Do not use real supplier data until access tests pass.
2. Configure the project Storage global file size limit to at least 2,000,000,000 bytes. A plan supporting this size is required. Run `supabase/schema.sql` once in SQL Editor. If bucket creation fails because of plan limits, fix the storage limit before rerunning the remaining statements (do not rerun the entire partially applied schema). Prefer running the entire schema as one transaction.
3. Copy Project URL and publishable (or legacy anon) key into `config.js`. Never place a service role key or database password in the frontend or GitHub.
4. In SQL Editor create the first importer profile, replacing the UUID with the user's ID from Authentication > Users:
   ```sql
   insert into public.profiles(id,role,name) values ('YOUR-USER-UUID','importer','Administrator');
   ```
5. Log in and create suppliers. For each supplier account, create a confirmed Auth user and then assign its profile with the correct supplier UUID (from Table Editor > suppliers):
   ```sql
   insert into public.profiles(id,role,name,supplier_id) values ('AUTH-USER-UUID','supplier','Supplier contact','SUPPLIER-UUID');
   ```
   For staff use the importer example with role `employee`. Account provisioning is administrator-only via Supabase, not a public registration form.
6. Upload `index.html`, `style.css`, `app.js`, `config.js`, `README.md`, and `supabase/` to the root of your GitHub repository. Remove old demo files or replace the existing index. Settings > Pages > Deploy from a branch > main > /(root). HTTPS is required. Alternatively serve the files on any static HTTPS host. For local testing: `python -m http.server 8000`, open `http://localhost:8000`.
7. Sign in and add your first supplier, then create a PO or RFQ. The dashboard counts reflect saved records. Select a card to see its matching records.

## Acceptance checks before production
- Create two suppliers and two supplier logins; confirm each cannot query the other's records, messages, attachments or alerts, including direct API requests.
- Confirm supplier cannot create PO, modify amounts, assign roles, or change another supplier's data.
- Create PO, RFQ, shipment, payment, claim and product; reload from another browser and check persistence. Change PO stage and check cards. Change ETA and send messages; sign in as recipient and check unread alerts.
- Upload a small file, then replace it; verify only a single object exists and cross-supplier download fails. Test a full 2 GB resumable upload on the configured paid plan. Configure storage quota, malware scanning and retention policies before production. File content is served as generic binary; original filenames are not preserved.
- Test logout, session expiry, mobile views and concurrent edits. Add backups, monitoring, audit logs and a staging environment before rollout. This version does not implement version conflict detection or a full audit trail.

## Architecture and limitations
Supabase Auth, PostgREST, PostgreSQL RLS and triggers are the backend. Supabase Storage is private; TUS uploads use a fixed object key per record. The browser uses pinned CDN imports for Supabase JS and tus-js-client. No separate Node server is necessary. GitHub Pages hosts only frontend files, not database or secrets. Supabase plan limits, CDN access, and actual project configuration must be verified. JS syntax was checked locally; no live Supabase project or credentials were provided, so SQL execution, browser integration and 2 GB uploads have not been verified.
