# Class Checklist
### CSCI6 final project: Hazel Hayashi and Milan Shim-Huang

A lightweight, local-first checklist web app for tracking assignments across
four classes. **No build step, no dependencies** — just three files.

## Features

- Four pastel class boxes in a **2×2 grid that fills the page**, each with a
  click-to-edit title and a color swatch to change its pastel color
- Long assignment lists **scroll inside their box**
- Add assignments with a **title**, **due date**, and optional internal
  **checkpoints** (each with its own due date), shown as sub-bullets
- Check off work — completed assignment titles get crossed out and greyed
- Completed items stay struck through for the day, then **disappear the next
  day** and live on in the **Completed Assignments** list (top-right button)
- **"Today's Work"** progress bar at the top fills based on the percent of
  today's boxes checked (assignments + checkpoints due today)
- Click the **+** in a class box's corner to enlarge and focus on that class;
  it becomes a **−** to go back
- **Double-click** any assignment to open its details: due date, checkpoint
  due dates, and a notes section (all editable)
- An assignment is **checked off automatically** once all of its checkpoints
  are done
- Set in an elegant serif typeface (Iowan Old Style / Palatino / Georgia)

## Run it locally

Either just open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Publish it on GitHub Pages

1. Create a new GitHub repository (e.g. `class-checklist`).
2. Upload `index.html`, `style.css`, `app.js`, and `README.md` to the
   repository root (you can drag & drop them in the GitHub web UI).
3. In the repo go to **Settings → Pages → Build and deployment**:
   - Source: **Deploy from a branch**
   - Branch: `main`, folder: `/ (root)`
   - Save
4. In a minute or two your app is live at
   `https://<your-username>.github.io/<repo-name>/`

## Notes & limitations

- Data is stored in your browser's **localStorage**, so it is tied to a
  specific device + browser. Open the site in the same browser on the same
  computer to see your lists.
- "The next day" is determined by your local date. If you leave the tab open
  past midnight, the app automatically rolls over (completed items move on,
  the progress bar recalculates).
- Items can be removed permanently via the ✕ on hover (active list) or the
  "Remove from list" button in Completed Assignments.

## AI use

- This app was created using the qwen3 small AI model, accessed through NRP. All CSCI6 students (Fall 2026 semester course taught by Professor David Bachman) were granted access to NRP AI models for the purpose of this final project.
