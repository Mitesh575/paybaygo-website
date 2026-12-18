"""Build local font instances from the homepage's variable fonts."""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

for family in ['geist','mono']:
    src=TTFont('assets/'+family+'.woff2')
    for weight in (450,550,650,760):
        result=instantiateVariableFont(src,{'wght':weight})
        result.flavor=None
        result.save(f'tex/{family}{weight}.ttf')
