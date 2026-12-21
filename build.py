import pathlib
r=pathlib.Path(__file__).parent; s=lambda n:(r/'src'/n).read_text()
head='''<title>Linear and quadratic lab</title>
<meta name="claude:search" content="Interactive maths simulator for linear and quadratic equations. Enter an equation, solve it step by step, move coefficient sliders to transform a 3D perspective graph, run taxi, water tank, ball and profit animations, and practise questions.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Space+Grotesk:wght@500;700&family=IBM+Plex+Mono:wght@400;600&display=swap">
'''
js='\n'.join(s(n) for n in ['math.js','graph.js','lab.js','sims.js','practice.js'])
page=head+'<style>\n'+s('style.css')+'</style>\n'+s('body.html')+'<script>\n'+js+'</script>\n'
# page.html is the version without the document wrapper
(r/'index.html').write_text('<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<style>body{margin:0}[hidden]{display:none!important}</style>\n'+page)
