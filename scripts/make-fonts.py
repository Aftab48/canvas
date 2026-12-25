# Builds the twelve woff2 files in styles/fonts/ from the original TTFs. Not part of the build: run it only to change
# which characters or features the site's fonts carry. A run with the same inputs gives the same bytes.
#
#   pip install fonttools==4.69.1 brotli==1.2.1
#   python scripts/make-fonts.py <folder holding the TTFs>
#
# The TTFs come from https://github.com/google/fonts. Save these ten files in one folder, under these names:
#   ofl/literata              Literata[opsz,wght].ttf  Literata-Italic[opsz,wght].ttf
#   ofl/barlow                Barlow-Regular.ttf  Barlow-Medium.ttf  Barlow-SemiBold.ttf
#   ofl/barlowsemicondensed   BarlowSemiCondensed-Regular.ttf  BarlowSemiCondensed-Medium.ttf  BarlowSemiCondensed-SemiBold.ttf
#   ofl/barlowcondensed       BarlowCondensed-SemiBold.ttf
#   ofl/roboto                Roboto[wdth,wght].ttf, which lends Barlow its rupee sign
#
# All of them are under the SIL Open Font License, and so are the files this writes. The licences sit beside them.
import os
import sys
import tempfile

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'styles', 'fonts')
TEXT = (
    'U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+0394,U+03A9,U+03BB,U+03BC,U+03C0,'
    'U+2000-206F,U+2070,U+2074-2079,U+2080-2089,U+20AC,U+20B9,U+2122,U+2190-2193,U+2212,U+2215,U+221A,U+221E,'
    'U+2248,U+2260,U+2264,U+2265'
)
RUPEE = 0x20B9
FEATURES = 'kern,mark,mkmk,ccmp,locl,liga,calt,rvrn,tnum,pnum,frac,numr,dnom,sups'
ROMAN, ITALIC, ROBOTO = 'Literata[opsz,wght].ttf', 'Literata-Italic[opsz,wght].ttf', 'Roboto[wdth,wght].ttf'
JOBS = [
    ('literata-400', ROMAN, {'opsz': 18, 'wght': 400}),
    ('literata-400-italic', ITALIC, {'opsz': 16, 'wght': 400}),
    ('literata-700', ROMAN, {'opsz': 18, 'wght': 700}),
    ('barlow-400', 'Barlow-Regular.ttf', None),
    ('barlow-500', 'Barlow-Medium.ttf', None),
    ('barlow-600', 'Barlow-SemiBold.ttf', None),
    ('barlow-semi-condensed-400', 'BarlowSemiCondensed-Regular.ttf', None),
    ('barlow-semi-condensed-500', 'BarlowSemiCondensed-Medium.ttf', None),
    ('barlow-semi-condensed-600', 'BarlowSemiCondensed-SemiBold.ttf', None),
    ('barlow-condensed-600', 'BarlowCondensed-SemiBold.ttf', None),
    ('roboto-rupee', ROBOTO, {'wdth': 100, 'wght': (400, 600)}),
    ('roboto-rupee-semi-condensed', ROBOTO, {'wdth': 87.5, 'wght': (400, 600)}),
]
# Minus, times, degree, micro, curly quotes and the en dash.
NEEDED = [0x2212, 0xD7, 0xB0, 0xB5, 0x2018, 0x2019, 0x201C, 0x201D, 0x2013]

if len(sys.argv) != 2:
    sys.exit('usage: python scripts/make-fonts.py <folder holding the TTFs>')
total = 0
with tempfile.TemporaryDirectory() as temporary:
    whole = os.path.join(temporary, 'whole.ttf')
    for name, source, axes in JOBS:
        font = TTFont(os.path.join(sys.argv[1], source), recalcTimestamp=False)
        if axes:
            font = instantiateVariableFont(font, axes)
        font.save(whole)
        out = os.path.join(OUT, name + '.woff2')
        only_rupee = 'rupee' in name
        subset.main([
            whole,
            '--unicodes=' + ('U+20B9' if only_rupee else TEXT),
            '--layout-features=' + ('' if only_rupee else FEATURES),
            '--no-hinting',
            '--flavor=woff2',
            '--output-file=' + out,
        ])
        built = TTFont(out)
        characters = built.getBestCmap()
        if only_rupee:
            assert list(characters) == [RUPEE], name
        else:
            assert all(c in characters for c in NEEDED), name
            assert 'tnum' in {r.FeatureTag for r in built['GSUB'].table.FeatureList.FeatureRecord}, name
            assert (RUPEE in characters) == name.startswith('literata'), name
        size = os.path.getsize(out)
        total += size
        print(f'{size:7} {name}')
print(f'{total:7} total')
