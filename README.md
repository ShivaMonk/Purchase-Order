# SupplyFlow — Supplier & Importer Portal

Source package derived from the supplied HTML demo. No build tools or dependencies are required.

## Run locally
Open `index.html` in a browser, or run `python -m http.server 8000` in this folder and visit http://localhost:8000.

## GitHub deployment
1. Extract the ZIP. Upload the contents (including `.github`) to the root of a GitHub repository on branch `main`.
2. In Settings → Pages → Build and deployment, select GitHub Actions.
3. In Actions, run Deploy SupplyFlow demo if it did not start automatically.
4. Open the URL displayed by the deployment. Alternatively, choose Deploy from a branch, main, /(root) instead of Actions.

## Source files
- index.html: original demo markup, with external assets.
- styles.css: original styling plus local record form styling.
- app.js: original navigation, sample PO workspace, role toggle and chat demo.
- records.js: create/edit/delete local records for suppliers, products, POs, RFQs, shipments, payments and claims.
- .github/workflows/pages.yml: optional GitHub Pages deployment.

## Limitations
This is a static prototype, not a production multi-user application. The original sample tables, dashboard metrics, order workspace, chat, QC, attachment and role switch remain illustrative. New records appear in separate local record tables and persist in localStorage on the same browser/origin; they are not linked to the sample workspace, synced between devices or backed up. Clearing browser storage deletes them. No secure login, supplier isolation, file storage, automatic alerts, or backend is implemented. GitHub Pages is static and should not be used for confidential business data. For production, add a server/API, database, authenticated supplier-scoped permissions, private object storage and tested workflows.
