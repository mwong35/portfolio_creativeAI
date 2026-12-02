"""Build the static portfolio and package each assignment for download."""
from dataclasses import dataclass
from html import escape
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile

SITE = Path(__file__).resolve().parent
ASSIGNMENTS = SITE.parent / "assignments"
ARCHIVE_PREFIX = "dda500-simstudent"
TOKEN = re.compile(r'\[([^\]\n]+)\]\((https?://[^\s)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`')

@dataclass
class Project:
    slug: str
    folder: str
    category: str
    title: str
    description: str
    cover: str = ""
    alt: str = ""
    primary: tuple = ()
    extras: tuple = ()

PROJECTS = [
    Project("essay", "01-essay", "A01: Text", "Keep the Override",
            "A response to Vernor Vinge about contesting automated decisions.",
            extras=(("Essay TXT", "essay.txt"),)),
    Project("code", "02-code", "A02: Code", "Room Tone",
            "A spectral gate you can see, hear, adjust, and export.",
            "cover.jpg", "A blue and amber spectrogram above a filtered waveform.",
            ("Open the sound study", "index.html"), (("Source ZIP", "source.zip"),)),
    Project("image", "03-image", "A03: Image", "The Missing Print",
            "Eight near-identical stairwells and one deliberate omission.",
            "the-missing-print.png", "Eight black-and-white prints of a stairwell surrounding an empty slot marked with red tape.",
            extras=(("Image PNG", "the-missing-print.png"),)),
    Project("video", "04-video", "A04: Video", "The Shape of a Delay",
            "A short procedural film about what a corrected copy leaves behind.",
            "poster.jpg", "Two folded metallic-looking ribbons in blue and copper.",
            extras=(("Film MP4", "the-shape-of-a-delay.mp4"), ("Rendering source", "render.py"))),
    Project("world", "05-world", "A05: World", "Village in Washes",
            "Explore a Paul Klee-inspired watercolor village made of generated 3D splats.",
            "cover.jpg", "Muted watercolor terraces, rose-colored houses, and a blue tower.",
            ("Enter the microworld", "index.html"), (("Self-contained export ZIP", "source.zip"),)),
    Project("final", "06-final", "Final", "Index of Small Sounds",
            "Compose a listening walk through the roof, stairwell and boiler room. Decide which quiet events travel with you.",
            "exhibition-still.jpg", "The roof score at dawn, with three sound sources and a route through the building.",
            ("Open the exhibition", "index.html"),
            (("Artist statement PDF", "artist-statement.pdf"), ("Source ZIP", "source.zip"),
             ("Score still", "exhibition-still.jpg"), ("Playback still", "exhibition-still-intake.jpg"),
             ("Comparison still", "exhibition-still-ledger.jpg"), ("Walkthrough MP4", "walkthrough.mp4"))),
]

def inline(text):
    result = []
    offset = 0
    for token in TOKEN.finditer(text):
        result.append(escape(text[offset:token.start()]))
        label, href, bold, code = token.groups()
        if href:
            result.append(f'<a href="{escape(href, quote=True)}">{escape(label)}</a>')
        elif bold:
            result.append(f'<strong>{escape(bold)}</strong>')
        else:
            result.append(f'<code>{escape(code)}</code>')
        offset = token.end()
    result.append(escape(text[offset:]))
    return "".join(result)

def markdown(text):
    parts = []
    for block in re.split(r'\n\s*\n', text.strip()):
        lines = block.splitlines()
        if all(line.startswith("- ") for line in lines):
            parts.append("<ul>" + "".join(f"<li>{inline(line[2:])}</li>" for line in lines) + "</ul>")
        elif len(lines) == 1 and re.match(r"^#{1,3} ", lines[0]):
            label = re.sub(r"^#{1,3} ", "", lines[0])
            parts.append(f"<h3>{inline(label)}</h3>")
        else:
            parts.append(f"<p>{inline(' '.join(lines))}</p>")
    return "\n".join(parts)

def shell(title, content, project=None):
    if project:
        masthead_class = "masthead masthead--project"
        nav = '<a class="home" href="index.html" aria-label="Portfolio home" title="Portfolio home">▦</a>\n' + thumbnails(project)
    else:
        masthead_class = "masthead"
        nav = '<div class="intro"><h1>Creative Practice with AI</h1><span aria-hidden="true">•</span><p>simulated student portfolio</p></div>'
    copy_script = '<script src="copy.js" defer></script>' if project else ""
    return f"""<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title>
<script src="theme.js"></script>
{copy_script}
<link rel="stylesheet" href="styles.css">
<header class="{masthead_class}">
{nav}
<div class="tools"><button type="button" id="about" title="About this template" aria-label="About this template" aria-haspopup="dialog" aria-controls="guide">ⓘ</button><button type="button" id="theme" aria-label="Switch to dark mode" title="Switch to dark mode">☾</button></div>
</header>
<main>{content}</main>
<dialog id="guide" aria-labelledby="guide-title">
<header class="guide-header">
<h2 id="guide-title">About this template</h2>
<form method="dialog"><button autofocus aria-label="Close" title="Close">×</button></form>
</header>
<div class="guide-body">
<p>This is a worked example for Creative Practice with AI. Codex played both the student and the AI collaborator. Use the six pages to plan how to show your own semester work.</p>
<h3>Work with an agent</h3><p>Give the agent your template copy, assignment checklist, archive location and links to your own Miro frames. You can start with this prompt.</p>
<blockquote>Inventory my work first. For each assignment and the final, list the evidence, a proposed public artifact, credits, and any missing or inaccessible files. Wait for my review before building. Use only my approved material. Ask me for missing reflections. Build and test one page per assignment and one for the final, then tell me what still needs my attention.</blockquote>
<h3>Build it by hand</h3>
<ol><li>Copy the template repository. The gallery download contains the assignment deliverables. The page builder lives separately in <code>portfolio/build.py</code>.</li>
<li>Compare your syllabus and your own Miro review frames with your files. In private notes, list each assignment, its original file, credits, and anything missing.</li>
<li>Replace the examples in <code>assignments/</code> with your approved work. Keep each brief in <code>BRIEF.md</code> and write your decisions and AI contributions in <code>PROCESS.md</code>. Keep a separate folder for the final.</li>
<li>Update the titles, covers, alt text and file links in <code>portfolio/build.py</code>. From the project root, run <code>python3 portfolio/build.py</code> and open <code>portfolio/index.html</code>. Check the cards, demos and downloads on desktop and phone.</li></ol>
<p>The builder includes the contents of each numbered folder in its ZIP. Keep private files, classmates’ work and raw archives outside those folders. Retain source credits for any Médiathèque placeholders you reuse.</p>
</div>
</dialog>
</html>
"""

def media(project, name):
    return f"../{ASSIGNMENTS.name}/{project.folder}/{name}"

def thumbnails(current):
    links = []
    for project in PROJECTS:
        label = escape(project.category, quote=True)
        selected = ' aria-current="page"' if project.slug == current.slug else ""
        cover = (f'<img src="{media(project, project.cover)}" alt="">' if project.cover
                 else '<span class="project-thumb-text" aria-hidden="true">Text</span>')
        links.append(f'<a class="project-thumb" href="{project.slug}.html" aria-label="{label}" title="{label}"{selected}>{cover}</a>')
    return '<nav class="project-nav" aria-label="Projects">' + "".join(links) + "</nav>"

def art(project):
    if project.slug == "essay":
        paragraphs = (ASSIGNMENTS / project.folder / "essay.txt").read_text().strip().split("\n\n")[1:]
        return '<article class="prose" aria-label="Essay">' + "".join(f"<p>{escape(p)}</p>" for p in paragraphs) + "</article>"
    if project.slug in {"video", "final"}:
        video = "the-shape-of-a-delay.mp4" if project.slug == "video" else "walkthrough.mp4"
        return f'<figure class="art"><video controls playsinline preload="metadata" poster="{media(project, project.cover)}" aria-label="{escape(project.title)}"><source src="{media(project, video)}" type="video/mp4"></video></figure>'
    return f'<figure class="art"><img src="{media(project, project.cover)}" alt="{escape(project.alt, quote=True)}"></figure>'

def card(project):
    cover = f'<img src="{media(project, project.cover)}" alt="" loading="lazy">' if project.cover else '<div class="cover-type" aria-hidden="true">Keep the<br>Override</div>'
    return f'<a class="card card--{project.slug}" href="{project.slug}.html">{cover}<div class="card-body"><h2>{project.category}</h2></div></a>'

def package(name, projects):
    archive = SITE / "deliverables" / f"{ARCHIVE_PREFIX}-{name}.zip"
    archive.parent.mkdir(exist_ok=True)
    with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=5) as bundle:
        for project in projects:
            folder = ASSIGNMENTS / project.folder
            for source in sorted(folder.rglob("*")):
                relative = source.relative_to(folder)
                if source.is_file() and not any(part.startswith(".") or part == "__pycache__" for part in relative.parts):
                    bundle.write(source, source.relative_to(ASSIGNMENTS))
    return archive.relative_to(SITE).as_posix()

def copy_heading(title, source):
    return f"""<div class="copy-heading">
<h2>{title}</h2>
<button class="copy-button" type="button" aria-label="Copy {title.lower()} as Markdown" title="Copy {title.lower()} as Markdown" hidden>⧉</button>
<textarea class="copy-source" readonly hidden>{escape(source)}</textarea>
<span class="copy-status" role="status"></span>
</div>"""

def detail(project, archive):
    folder = ASSIGNMENTS / project.folder
    brief = (folder / "BRIEF.md").read_text()
    brief_body = brief.split("\n\n", 1)[1]
    process = (folder / "PROCESS.md").read_text()
    launch = ""
    if project.primary:
        label, target = project.primary
        launch = f'<a class="launch" href="{media(project, target)}">{label}<span aria-hidden="true">↗</span></a>'
    downloads = [("Deliverables ZIP", archive)] + [(label, media(project, target)) for label, target in project.extras]
    download_items = "".join(f'<li><a class="download" href="{target}" download>{label}</a></li>' for label, target in downloads)
    return f"""
<section class="hero"><div class="kicker">{project.category}</div><h1>{project.title}</h1><p class="summary">{project.description}</p></section>
<div class="detail">
<div>{art(project)}{launch}
<section class="downloads" aria-labelledby="downloads-title"><h2 id="downloads-title">Downloads</h2><ul>{download_items}</ul></section>
<section class="process">{copy_heading("Process", process)}{markdown(process)}</section></div>
<aside class="brief" aria-label="Assignment brief">{copy_heading("Assignment brief", brief)}{markdown(brief_body)}</aside>
</div>
"""

archive = package("deliverables", PROJECTS)
cards = "\n".join(card(project) for project in PROJECTS)
landing = f"""
<section id="works" class="grid" aria-label="Six assignments">{cards}</section>
<footer class="gallery-footer"><a class="download" href="{archive}" download>Download deliverables archive</a></footer>
"""
(SITE / "index.html").write_text(shell("Creative Practice with AI — simulated student portfolio", landing), encoding="utf-8")
for item in PROJECTS:
    assignment = "final" if item.slug == "final" else "a" + item.folder.split("-", 1)[0]
    archive = package(assignment, [item])
    (SITE / f"{item.slug}.html").write_text(shell(f"{item.title} — Creative Practice with AI", detail(item, archive), item), encoding="utf-8")
