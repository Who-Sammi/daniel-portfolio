# Photo Edit Request • redesign in progress

This branch must not replace production yet. The old index is still present because the workspace disconnected during the upload. A draft Worker is saved separately in backend/worker.mjs; it is not deployed.

## Recover the draft
First session created photo-edit-request-draft/ (index.html, style.css, app.js, config.js, assets/, backend/, tests/worker.test.mjs, README.md) and photo-edit-request-preview.html in /workspace/scratch/220ce108fb23. The full bundled preview upload stalled and was not confirmed. Recover locally if possible and upload in manageable pieces. Git blob/tree creation returned a 422 for apparently created binary blobs; do not assume they persist. Use a normal authenticated Git workflow or smaller verified content uploads.

## Visual direction
Original cinematic black studio landing page, monochrome type, generous editorial spacing, custom crop-mark wordmark, asymmetric gallery with interactive comparison handles, no excessive cards or fabricated statistics. Build a large-format hero, selected work, services, three-step process, request form, footer. The design sources consulted included dark.design and editorial photography portfolios. The draft h1 is "Every detail matters." The user wants photography as the dominant element.

Licensed originals:
- Kamil Kalkan, cinematic woman portrait jNWXW0kWqJ0; https://images.unsplash.com/photo-1763677594421-f58e50cce64d
- Esther Masscheleyn, dark studio portrait _d0Uv9sIEmY; https://images.unsplash.com/photo-1714462396037-1cf060ec3be9
- National Library of Wales archive Z_TPxtyAFIo (public domain/Unsplash); https://images.unsplash.com/photo-1679840213102-6d6ebcc10027
- Joppe Spaa dark product Y8kwv9_Vay8; https://images.unsplash.com/photo-1598634222670-87c5f558119c
- Existing licensed photos: Houcine Ncib QkJNoImzhuk, Esther Masscheleyn YZ_tIQod17A, Emmanuel Akinte ZsCQOoi8VDg, Ainur Iman 2jClHd6wceI, Micah & Sammie Chaffin ipT_602ZLS8. See previous README.
The existing people-removal/addition before/after examples are embedded in old index. Addition is a simulated before by AI-assisted removal; the after is the original. Existing gallery comparisons are demonstrations, not customer projects. Do not misrepresent illustrative color and tonal treatments as actual restoration or manual editing. Replace with authorized real client before/afters when available. No unapproved client pictures.

## Backend
Use Cloudflare private R2 + Worker + Turnstile and fixed verified email destination, while GitHub Pages serves the website. Local tests passed 12 scenarios with mocked bindings before environment disconnected; the recovered Worker version must be re-tested. The production upload must never be available until deployed and verified. Add rate limiting and review actual retention policy and privacy disclosures; file signature checks are not malware scanning. Do not allow public R2 reads, public file retrieval or commit user data/secrets.

The selected Cloudflare account was signed in, but email verification was required to access R2. It had no domains listed. Determine account that controls photoeditrequest.com and approved notification destination. R2 can require metered billing; obtain approval if required. Configure domain and HTTPS only after verified ownership. Preserve existing DNS. Ko-fi payment link https://ko-fi.com/daniel_akky.

## Final review
Browser-based QA was blocked by failed local preview connection/workspace. Test actual desktop, tablet and mobile layout, Chrome/Safari, accessibility, keyboard comparisons, links, performance, secure end-to-end upload with non-client synthetic test files and notification receipt. Keep current main production page unchanged until redesign is tested and ready. Review and remove draft noindex before deployment.
