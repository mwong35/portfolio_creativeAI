# Creative Practice with AI · Portfolio template

A static semester portfolio for DDA500. This worked example includes five assignments and a final project. Codex played the simulated student and the AI collaborator. Use the layout and build process as a starting point for your own work.

## Get a copy and preview it

On GitHub, choose **Use this template** to start a repository of your own, or choose **Code → Download ZIP** and extract it. Open [portfolio/index.html](portfolio/index.html) from your local copy in a browser. The HTML, demo media, and download ZIPs are included.

For a local HTTP preview, run this from the repository root and open [the gallery](http://localhost:8000/portfolio/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

## Make it yours

The project sources and deliverables live in [assignments/](assignments/). The site builder, styles, and generated pages and ZIPs live in [portfolio/](portfolio/).

| Folder | Worked example |
| --- | --- |
| [01-essay/](assignments/01-essay/) | **Text** · *Keep the Override* |
| [02-code/](assignments/02-code/) | **Code** · *Room Tone*, an interactive spectral gate |
| [03-image/](assignments/03-image/) | **Image** · *The Missing Print* |
| [04-video/](assignments/04-video/) | **Video** · *The Shape of a Delay*, a procedural film |
| [05-world/](assignments/05-world/) | **World** · *Village in Washes*, a Three.js splat scene |
| [06-final/](assignments/06-final/) | **Final** · *Index of Small Sounds*, an interactive listening walk |

1. Make a private inventory. List each assignment and the final, what you have, what you can share, its credits, and what is missing. Use your syllabus, your own review notes, and your original files.
2. Replace the example files with your own work. Keep the assignment requirements in `BRIEF.md` and write your decisions, process, and AI contributions in `PROCESS.md`. Credit any public references or third-party assets you use. Keep private material and raw archives outside the numbered folders. The builder includes the files in each folder in its downloadable ZIP.
3. Edit `PROJECTS` in [portfolio/build.py](portfolio/build.py) for page titles, descriptions, covers, alt text, and file links. Set `ARCHIVE_PREFIX` to name your downloads. Set the gallery heading and About text in `shell()`, and the browser tab title in the gallery build call. Edit [portfolio/styles.css](portfolio/styles.css) to change the visual design.
4. Rebuild from the repository root. The portfolio builder uses Python 3’s standard library. Commit the regenerated HTML and ZIPs with the source changes if you publish your copy.

   ```sh
   python3 portfolio/build.py
   ```

   If you change the archive prefix or remove or rename a project, also remove the obsolete generated pages and ZIPs.

5. Check the gallery and each project at desktop and phone widths. Test video, demos, copy buttons, and downloads. Inspect the contents of your ZIPs before sharing.

The Text example reads `assignments/01-essay/essay.txt`. Put the title on the first line and separate the body paragraphs with blank lines. Its typographic cover is defined in `card()`. The Video and Final pages use local MP4s. If you change their filenames or display formats, update `art()` as well as the download links. Standalone demo pages are linked from their own project pages. The World demo uses WebGL 2 and includes a still fallback.

The build assembles the website and packages the supplied media. For work on the demos themselves, see their assignment folders. The A04 film renderer uses Pillow and FFmpeg and supports custom font paths through `FILM_FONT_BOLD`, `FILM_FONT_MONO`, and `FILM_FONT_REGULAR`. The A05 Three.js bundle is checked in, with rebuild steps in its README.

## Use an agent

Open your copy in an agent and point it to [AGENTS.md](AGENTS.md). Give it the course checklist, the location of your own archive, and links to your own review frames if they help identify files. Ask it to inventory the work and flag missing items before changing the site. Share only material you have permission to use.

## Deploy with GitHub Pages

The worked example is [published on GitHub Pages](https://languel.github.io/portfolio-cpai/).

1. In your own repository, open **Settings → Pages** and choose **GitHub Actions** as the source under **Build and deployment**.
2. From the repository root, run the build and checks. Review the source folders and the generated ZIPs before committing and pushing to `main`.

   ```sh
   python3 portfolio/build.py
   python3 scripts/check_portfolio.py
   ```

3. Open **Actions → Check and deploy portfolio**. The workflow checks local links and ZIP contents, then publishes the fresh build if those checks pass.
4. Open the URL in **Settings → Pages**. Check the gallery, a direct project URL, and a download from the public site. Repeat after renaming your repository or changing its domain. [GitHub Pages setup guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Move to another static host

Commit your final changes, then make a clean copy of the files needed by the site. Run these commands from the repository root with Git and Python 3 installed.

```sh
site="$(mktemp -d)"
git archive HEAD index.html portfolio assignments | tar -x --exclude=portfolio/deliverables -C "$site"
python3 "$site/portfolio/build.py"
python3 scripts/check_portfolio.py "$site"
printf 'Upload the contents of %s\n' "$site"
```

Upload the **contents** of that directory to your provider’s public web root or to a single subfolder. Keep `index.html`, `portfolio/`, and `assignments/` side by side. Open the destination URL and check a direct project link, media playback, and a ZIP download. Use the hosting provider’s domain and HTTPS settings if you are moving a custom domain too.
