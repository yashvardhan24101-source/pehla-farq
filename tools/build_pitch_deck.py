"""Build a text-extractable, eight-page Round 2 pitch PDF. Not a runtime dependency."""
from pathlib import Path
import json
import re
from xml.sax.saxutils import escape

from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import reportlab
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output' / 'pdf'
OUT.mkdir(parents=True, exist_ok=True)
PDF = OUT / 'pehla-farq-round2-pitch.pdf'
W, H = 960, 540
PAPER, INK, PURPLE, MUTED = '#F6F5F1', '#202237', '#6250CC', '#64697D'
LINE, PALE, WHITE = '#DEDCE7', '#EDE8FA', '#FFFFFF'
font_dir = Path(reportlab.__file__).parent / 'fonts'
regular = Path('C:/Windows/Fonts/arial.ttf')
bold = Path('C:/Windows/Fonts/arialbd.ttf')
if not regular.exists():
    regular, bold = font_dir / 'Vera.ttf', font_dir / 'VeraBd.ttf'
pdfmetrics.registerFont(TTFont('PF', str(regular)))
pdfmetrics.registerFont(TTFont('PF-Bold', str(bold)))
pdfmetrics.registerFontFamily('PF', normal='PF', bold='PF-Bold', italic='PF', boldItalic='PF-Bold')

SOURCES = {
    'annual': 'https://indianexpress.com/article/education/aicte-data-btech-seats-fill-fast-as-computer-science-drives-enrolment-to-eight-year-high-10166287/',
    'population': 'https://sansad.in/getFile/annex/267/AU2904_iMUurX.pdf?source=pqars',
    'learning': 'https://www.anthropic.com/research/AI-assistance-coding-skills',
    'repo': 'https://github.com/yashvardhan24101-source/pehla-farq',
    'ci': 'https://github.com/yashvardhan24101-source/pehla-farq/actions/runs/46251658996',
    'demo': 'https://pehla-farq-lab.rmnphd123.chatgpt.site/',
}
c = canvas.Canvas(str(PDF), pagesize=(W, H), pageCompression=1)
c.setTitle('Pehla Farq - Round 2 Pitch')
c.setAuthor('Pehla Farq')
c.setSubject('Education track: voice-first coding practice for first-year engineering students')
page = 0
all_text = []


def rect(x, top, width, height, fill, border=None, radius=12):
    c.setFillColor(HexColor(fill))
    c.setStrokeColor(HexColor(border or fill))
    c.setLineWidth(.7)
    c.roundRect(x, H-top-height, width, height, radius, fill=1, stroke=bool(border))


def para(text, x, top, width, size=13, color=INK, bold=False, max_height=None, leading=None):
    style = ParagraphStyle('p', fontName='PF-Bold' if bold else 'PF', fontSize=size,
                           leading=leading or size*1.4, textColor=HexColor(color), spaceAfter=0)
    p = Paragraph(text, style)
    _, height = p.wrap(width, H)
    if max_height is not None and height > max_height + .1:
        raise ValueError(f'Page {page}: text needs {height:.1f}px, only {max_height}px: {text[:80]}')
    if top + height > H-16:
        raise ValueError(f'Page {page}: text below page: {text[:70]}')
    p.drawOn(c, x, H-top-height)
    all_text.append(re.sub('<[^>]+>', '', text))
    return top + height


def label(text, x, top, color=PURPLE, size=9):
    return para(escape(text.upper()), x, top, 850, size, color, True)


def start(title, chapter, number):
    global page
    if page:
        c.showPage()
    page += 1
    c.setFillColor(HexColor(PAPER)); c.rect(0, 0, W, H, fill=1, stroke=0)
    rect(40, 23, 29, 29, INK, radius=8)
    para('pf', 46, 24, 23, 18, WHITE, True)
    para('Pehla Farq', 80, 25, 230, 12, INK, True)
    para('SCALER x WISPR FLOW / EDUCATION / ROUND 2', 478, 30, 442, 8, MUTED)
    c.setStrokeColor(HexColor(LINE)); c.line(40, H-66, 920, H-66)
    label(chapter, 44, 84)
    if title:
        para(title, 44, 105, 872, 32, INK, True, max_height=86, leading=37)
    para('Working prototype. Prepared 29 November 2026.', 44, 507, 680, 7.5, MUTED)
    para(f'{number:02d} / 08', 858, 505, 65, 9, PURPLE, True)
    c.bookmarkPage(f'page-{number}')
    c.addOutlineEntry(chapter, f'page-{number}', level=0)


def note(text, top=481, width=872):
    para(text, 44, top, width, 8, MUTED, max_height=24, leading=10.5)


def card(x, top, width, height, number, title, body, dark=False):
    rect(x, top, width, height, INK if dark else WHITE, None if dark else LINE)
    para(number, x+19, top+15, width-38, 36, '#BEAFF4' if dark else PURPLE, True, max_height=50, leading=43)
    para(title, x+19, top+66, width-38, 12, WHITE if dark else INK, True, max_height=36)
    para(body, x+19, top+103, width-38, 11, '#CCCADC' if dark else MUTED,
         max_height=height-113, leading=15)


start('', 'Problem and solution', 1)
para('You have the code.<br/>Can you explain it?', 44, 121, 550, 46, INK, True, max_height=160, leading=53)
para('Voice-first coding practice for first-year engineering students, including students who use AI to write code.',
     47, 253, 514, 17, MUTED, max_height=85, leading=24)
para('Predict aloud. Confirm your meaning. Inspect the execution. Try a fresh case.', 47, 347, 505, 14, PURPLE, True, max_height=48)
rect(629, 115, 287, 277, INK, radius=16)
label('Annual intake context [1]', 650, 136, '#B6A5EE', 9)
para('12.53', 650, 172, 250, 68, WHITE, True, max_height=85, leading=78)
para('lakh seats filled', 654, 253, 240, 22, '#C5B7F0', True)
para('BTech programmes in India<br/>Academic year 2024-25', 654, 301, 236, 13, '#D8D5E4', max_height=52)
para('Annual-cohort proxy, not a verified 2026 first-year headcount.', 654, 354, 235, 9, '#B5B3C8', max_height=30)
for x, big, text in [(44, '8', 'curated coding exercises'), (342, '4', 'programming / web languages'), (640, '0', 'runtime model API keys required')]:
    rect(x, 419, 276, 56, WHITE, LINE, 9)
    para(big, x+16, 429, 38, 25, PURPLE, True)
    para(text, x+65, 436, 194, 11, MUTED, max_height=30)
note('[1] AICTE figures reported by The Indian Express, 3 Aug 2025. Definitions and source links appear on page 8.')

start('Working code can hide<br/>a weak explanation.', 'Problem / Why understanding still matters', 2)
para('A student can submit a working AI-assisted program and still struggle to explain a variable change or predict a one-line edit during a viva.',
     44, 193, 552, 15, MUTED, max_height=85, leading=21)
label('External research, not our product results [3]', 44, 290, size=8)
for top, text, value, fill in [(320, 'AI-assisted group', 50, PURPLE), (375, 'Without AI assistance', 67, '#34394F')]:
    para(text, 44, top, 195, 12, INK, True)
    rect(241, top+3, 274, 18, '#E6E1EF', radius=5)
    rect(241, top+3, 274*value/100, 18, fill, radius=5)
    para(f'{value}%', 531, top-2, 75, 20, fill, True)
rect(637, 187, 279, 268, WHITE, LINE)
para('17', 657, 204, 235, 64, PURPLE, True, max_height=85, leading=78)
para('percentage-point quiz gap', 660, 289, 235, 15, INK, True, max_height=44)
para('52 mostly junior developers learning an unfamiliar Python library. Comprehension was tested immediately after the task.',
     660, 344, 232, 12, MUTED, max_height=88, leading=17)
note('[3] Anthropic randomized study, Jan 2026. This small experiment is not an Indian student survey or evidence that Pehla Farq improves learning.', 475)

start('A spoken explanation becomes<br/>a testable prediction.', 'Solution / What the prototype does', 3)
steps = [
    ('01', 'Predict', 'Read the code. Say the expected result and the reason in English or Hinglish.'),
    ('02', 'Confirm', 'The coach reads its interpretation. Confirm it or correct it before feedback.'),
    ('03', 'Inspect', 'Follow a verified execution trace. Result and reasoning are checked separately.'),
    ('04', 'Change', 'Request a supported code change and compare the two executions.'),
    ('05', 'Transfer', 'Explain a fresh example before its execution trace appears.'),
    ('06', 'Keep the discovery', 'Compare your two explanations. Save a record or revisit the idea.'),
]
for i, (n, title, body) in enumerate(steps):
    x, top = 44+(i%3)*298, 194+(i//3)*122
    rect(x, top, 276, 108, WHITE, LINE)
    label(n+' / '+title, x+16, top+13, size=9)
    para(body, x+16, top+39, 244, 12, MUTED, max_height=61, leading=17)
para('<b>8 exercises in 4 languages:</b> Python, JavaScript, C++ and CSS. Teach the coach reverses the viva with a deliberately wrong practice claim.',
     44, 451, 872, 11, MUTED, max_height=34)

start('Start with first-year students.<br/>Measure demand campus by campus.', 'Users / Potential audience', 4)
card(44, 194, 276, 223, '40.83 lakh', 'Engineering &amp; technology UG enrolments [2]',
     'AISHE 2022-23 provisional figure. Includes all undergraduate years. This is broad context, not our first-year market size.')
card(342, 194, 276, 223, '12.53 lakh', 'BTech seats filled in 2024-25 [1]',
     'A reported annual-cohort proxy. We do not label it as the current nationwide first-year roll count.')
card(640, 194, 276, 223, '300', 'Planned invitations across 3 colleges',
     '3 colleges x 100 first-year students. A recruitment assumption, not registered users or confirmed college partnerships.', True)
para('<b>Initial user:</b> a first-year student preparing for an introductory coding lab or viva, using English or Hinglish. Faculty and seniors are potential distribution partners.',
     44, 435, 872, 12, MUTED, max_height=40)
note('[1][2] Different years and definitions. Enrolment totals do not establish problem prevalence, willingness to use the app or paying demand.', 480)

start('The core app starts with<br/>zero secret keys.', 'Dependencies / Cost and service failure', 5)
rows = [
    ('Browser speech', 'SpeechRecognition and speechSynthesis support Voice Viva. Browser/provider/network support varies.', 'If unavailable, use typed answers or installed Flow dictation. Text lessons remain usable.'),
    ('Wispr Flow', 'An installed dictation app can write into focused fields. Its account and licence terms are external.', 'No Wispr API key is required. Browser microphone and typing provide alternative input paths.'),
    ('Lesson engine', 'Deterministic JavaScript rules, curated native-runtime traces and browser-measured CSS. No runtime LLM.', 'No per-turn model inference bill. Coverage is limited to the supported exercises and wording patterns.'),
    ('Runtime / hosting', 'Node 24 and SQLite run through Docker. The optional hosted demo uses a Sites Worker and D1.', 'If hosting costs rise or that service fails, self-host the same Node/SQLite app. Keep exports and database backups.'),
]
xs, widths = [44, 201, 558], [157, 357, 358]
for x, width, title in zip(xs, widths, ['Dependency', 'What it does', 'If cost or availability changes']):
    rect(x, 190, width, 30, INK, radius=0)
    para(title, x+12, 198, width-24, 10, WHITE, True, max_height=18)
for i, row in enumerate(rows):
    top = 220+i*60
    for j, (x, width, text) in enumerate(zip(xs, widths, row)):
        rect(x, top, width, 60, WHITE if i%2==0 else '#EFEDF4', radius=0)
        para(escape(text), x+12, top+8, width-24, 10.5, INK if j==0 else MUTED, j==0, max_height=49, leading=13.5)
note('App stores submitted text and progress, not audio. The speech provider may process audio remotely. HTTPS or localhost is needed for browser microphone access.', 475)

start('Reach the first 10 students<br/>through a real lab need.', 'Launch plan / Planned milestones, not traction', 6)
card(44, 195, 276, 226, '10', 'First consenting student testers',
     'Seek a coding-club or faculty introduction. Run one lab task each. Observe transcript corrections and the fresh explanation.')
card(342, 195, 276, 226, '300', 'Next invitations after fixing failures',
     'Invite 100 students at each of 3 colleges through permission-based group posts and a short pre-viva demo.')
card(640, 195, 276, 226, '20,000', 'Illustrative expansion capacity',
     '100 colleges x 200 learners. A planning scenario, not a forecast, signed pipeline or current user count.', True)
para('<b>Initial decision targets:</b> at least 8 of 10 testers finish unaided, and 5 of 10 return within 7 days. Record fresh-case reasoning separately and publish failures. These are proposed pilot gates, not achieved results.',
     44, 439, 872, 12, MUTED, max_height=45)

start('Working software first.<br/>Student validation next.', 'Evidence / Current prototype', 7)
for x, big, title, body in [
    (44, '39', 'Automated tests passing', 'Lesson semantics, persistence, correction, cancellation and exports.'),
    (267, '8', 'Complete exercise flows', 'Python, JavaScript, C++ and CSS, with initial, changed and fresh cases.'),
    (490, '5', 'Simulated agent walkthroughs', 'Scripted text personas. They are not real students or audio tests.'),
    (713, '0', 'Real student trials collected', 'No claimed learning gain, speech accuracy or adoption result.'),
]:
    card(x, 194, 203, 224, big, title, body)
rect(44, 437, 872, 45, INK, radius=8)
para('docker compose up --build', 61, 447, 370, 15, WHITE, True)
para('localhost:3000  /  SQLite persists across restart  /  no .env needed', 440, 451, 455, 9, '#C9C4DB')
note('Project evidence: public source and successful Docker CI for the code baseline. Speech accent/noise and real-student usability remain unvalidated.', 485)

start('Try the prototype.<br/>Read the evidence behind the numbers.', 'Links / Sources and definitions', 8)
for top, title, url in [(190, 'LIVE DEMO - OPTIONAL SUBMISSION LINK', SOURCES['demo']), (244, 'PUBLIC GITHUB - CODE, COMPOSE AND DOCUMENTATION', SOURCES['repo'])]:
    label(title, 44, top, size=8)
    para(f'<link href="{escape(url)}" color="{PURPLE}">{escape(url)}</link>', 44, top+18, 872, 12, max_height=25)
refs = [
    ('[1] AICTE annual intake figures reported by The Indian Express, 3 Aug 2025. 12.53 lakh BTech seats filled in AY 2024-25. We use this as an annual-cohort proxy, not a 2026 first-year census.', SOURCES['annual']),
    ('[2] Ministry of Education, Rajya Sabha answer 2904, 26 Mar 2025, page 1. 40,83,464 engineering and technology UG enrolments in 2022-23 (provisional), across all UG years.', SOURCES['population']),
    ('[3] Anthropic, 29 Jan 2026. Randomized study of 52 mostly junior developers learning Trio. Immediate quiz: 50% with AI, 67% without. No claim that this measures Indian students or validates our product.', SOURCES['learning']),
    ('[4] Pehla Farq: 39 automated tests and Docker verification. Code baseline 966eeb1. Simulated walkthroughs and explicit limitations are in the repository.', SOURCES['ci']),
]
top = 310
for description, url in refs:
    para(escape(description), 44, top, 872, 8.5, MUTED, max_height=25, leading=11)
    para(f'<link href="{escape(url)}" color="{PURPLE}">{escape(url)}</link>', 44, top+25, 872, 6.4, max_height=17, leading=8)
    top += 43
note('The numbers 10, 300, 20,000, 8/10 and 5/10 are explicit planning assumptions or targets. Recruitment has not started.', 486)

c.save()
reader = PdfReader(str(PDF))
assert len(reader.pages) == 8
extracted = [p.extract_text() or '' for p in reader.pages]
text = '\n\n'.join(extracted)
for expected in ['12.53', '40.83', '52', '50%', '67%', '39', '300', '20,000', 'Dependencies', 'Launch plan', 'docker compose up --build']:
    assert expected.lower() in text.lower(), f'Missing extractable text: {expected}'
for i, page_text in enumerate(extracted, 1):
    assert len(page_text.strip()) > 250, f'Page {i} has insufficient extractable text'
(OUT / 'pehla-farq-round2-pitch.txt').write_text(text, encoding='utf-8')
print(json.dumps({'pdf': str(PDF), 'pages': len(reader.pages), 'selectable_text_characters': len(text), 'size_bytes': PDF.stat().st_size}, indent=2))
