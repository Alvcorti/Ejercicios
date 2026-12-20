# Snapshot of the visible columns of the "Ejercicios" tab on 15 Dec 2026 (name, category, visible, players, age, objective, duration).
# Descriptions and images left out: they don't affect how the builder chooses.
import csv, io
ROWS = [
("1v1 Competition","Technical","Sí","4-12","All","1v1, Dribbling","12 min"),
("Directional Rondo","Possession Game","Sí","10-12","U11-U19","Possession, Transition","15 min"),
("Defensive Line Work","Position Game","No","12","U13-U19","Defending","15 min"),
("Pass and Move Profiles","Technical","Sí","5","All","Passing & receiving","10 min"),
("1v3 Situation Attacking Third","Situation Game","No","10","U11-U19","Finishing, Creating chances","15 min"),
("Possession 7v5 Switch to Progress","Possession Game","Sí","12","U11-U19","Possession, Progression","15 min"),
("Aerial Reception Ross","Technical","No","5","U9-U19","Passing & receiving","12 min"),
("Situation U13 7v5","Situation Game","No","12","U13-U14","Build-up, Progression","20 min"),
("Mirror 1v1 Defense","Technical","No","2","All","1v1, Defending","8 min"),
("Game 7v7 Break the Line","Game","Sí","14","U9-U10","Breaking lines, Progression","20 min"),
("Pass and Move Squares","Technical","Sí","12+","All","Passing & receiving","12 min"),
("Technical Aerial","Technical","No","7","U11-U19","Passing & receiving","15 min"),
("Build From The Back","Situation Game","No","13","U11-U19","Build-up","20 min"),
("4v4+4 Overloads","Possession Game","Sí","12","U9-U19","Possession","15 min"),
("Attacking the Mid Third Situation","Situation Game","No","13","U11-U19","Progression, Creating chances","20 min"),
("Build Up 9v9 Situation","Situation Game","No","12","U11-U12","Build-up","20 min"),
("3v2 Attacking Mid Third","Situation Game","No","10","U11-U19","Creating chances, Finishing","15 min"),
("Game 7v7 Build Up","Game","Sí","14","U9-U10","Build-up","20 min"),
("Build Up 8v6","Situation Game","Sí","15","U11-U19","Build-up","20 min"),
("7v4 Finishing Rondo","Rondo","Sí","11","U11-U19","Possession, Finishing","15 min"),
("4v4 Attacking 3rd","Situation Game","No","14","U11-U19","Creating chances, Finishing","20 min"),
("8v5 Attacking Situation","Situation Game","Sí","13","U11-U12","Creating chances, Finishing","20 min"),
("Individual Defense Game","Technical","Sí","12","U9-U19","Defending, 1v1","15 min"),
("Breaking the Line 3v2 +1","Situation Game","No","14","U11-U19","Breaking lines, Progression","20 min"),
("Lateral Cross Activity","Finishing","No","14","U11-U19","Finishing","15 min"),
("Pass and Move Attack Space","Technical","No","6+","U9-U19","Passing & receiving","12 min"),
("Possession 8v5","Possession Game","Sí","13","U11-U19","Possession","15 min"),
("Double Area","Game","No","12","U11-U19","Build-up, Defending","20 min"),
("7v7 Compact Defending Game","Game","No","14","U9-U10","Defending, Pressing","20 min"),
("Rondo Transition to 8v4","Rondo","Sí","13","U11-U19","Possession, Transition","20 min"),
("Situation Build Up with ST","Situation Game","No","12","U11-U19","Build-up, Progression","20 min"),
("Possession 5v5 +3","Possession Game","Sí","13","U11-U19","Possession","15 min"),
("5v5 Compact Defending","Possession Game","No","10","U11-U19","Defending, Pressing","15 min"),
("6v6 Small Sided","Possession Game","Sí","12","U9-U19","Possession, Transition","15 min"),
("Aerial Reception Alex","Technical","No","13","U11-U19","Passing & receiving","15 min"),
("5v4 Compact Defending","Game","No","10","U11-U19","Defending","15 min"),
("Break the Line 4v2","Position Game","Sí","12","U11-U19","Breaking lines, Possession","15 min"),
("Finishing Rondo 5v4 +2","Rondo","No","12","U11-U19","Possession, Finishing","15 min"),
("3v3 Finishing","Finishing","Sí","13","U11-U19","Finishing, Transition","15 min"),
("5 Team Rondo","Rondo","Sí","10","U9-U19","Possession, Transition","12 min"),
("Conditional Rondo","Rondo","Sí","5+","All","Possession","10 min"),
("Directional Rondo 2","Rondo","Sí","10","U11-U19","Possession, Transition","12 min"),
("Penetrating Pass Rondo","Rondo","Sí","10","U11-U19","Breaking lines, Possession","12 min"),
("Positional Rondo 5v2","Rondo","Sí","15","U11-U19","Breaking lines, Possession","15 min"),
("Positional Rondo","Rondo","Sí","12","U11-U19","Possession, Breaking lines","15 min"),
("Rondo 4v1","Rondo","Sí","5","All","Possession","8 min"),
("Rondo 4v2","Rondo","Sí","6","U9-U19","Possession","10 min"),
("Transfer and Score Rondo","Rondo","Sí","10","U11-U19","Possession, Transition","12 min"),
("Transitional Rondo","Rondo","Sí","11","U11-U19","Possession, Transition","15 min"),
("3 Team 4v2 Rondo","Rondo","Sí","12","U9-U19","Possession, Transition","12 min"),
("4 Team Fitness Rondo","Rondo","Sí","16","U13-U19","Possession, Transition","4x3 min"),
("4-2-3-1 Rondo","Rondo","Sí","16","U13-U19","Possession, Progression","15 min"),
("7v4 Rondo","Rondo","Sí","11","U11-U19","Possession, Finishing","12 min"),
("Breakout Finish Rondo","Rondo","Sí","10","U13-U19","Possession, Finishing","15 min"),
("Finishing Rondo","Rondo","Sí","6","U11-U19","Possession, Finishing","12 min"),
("Mannequin Rondo","Rondo","Sí","5","U9-U19","Possession, Breaking lines","10 min"),
("Overloads Directional Rondo","Rondo","Sí","11","U11-U19","Possession, Progression","12 min"),
("Progressive Rondo","Rondo","Sí","15","U11-U19","Breaking lines, Progression","15 min"),
("Switching Play Fitness Rondos","Rondo","Sí","14","U13-U19","Possession, Transition","4x3 min"),
("1v1 +4","Technical","Sí","6","All","1v1, Dribbling","10 min"),
("2v2 Lateral Cross and Counter","Finishing","Sí","10","U11-U19","Finishing, Transition","15 min"),
("2v2 Overloads","Game","Sí","8","U9-U19","Creating chances, Pressing","12 min"),
("3 Team Possession 6v3","Possession Game","Sí","9","U9-U19","Possession, Transition","12 min"),
("3 Team Possession Breaking the Line","Possession Game","Sí","18","U13-U19","Build-up, Breaking lines","15 min"),
("3v1 Possession Transfers","Possession Game","Sí","12","U11-U19","Possession","15 min"),
("3v2 Build Up","Situation Game","Sí","12","U11-U19","Build-up","15 min"),
("3v3 +2 Creating Opportunities in Central Areas","Game","Sí","10","U11-U19","Possession, Creating chances","15 min"),
("4v2 Build Up","Game","Sí","10","U9-U19","Build-up, Breaking lines","12 min"),
("4v4 +3 Finishing","Position Game","Sí","11","U13-U19","Possession","12 min"),
("4v4 +3 Positional Possession","Position Game","Sí","11","U13-U19","Possession","12 min"),
("5v5 +2 Possession Game","Possession Game","Sí","12","U11-U19","Possession, Transition","15 min"),
("Breaking Lines Position Game","Position Game","Sí","12","U11-U19","Breaking lines","15 min"),
("Build Up Center Midfields","Game","Sí","10","U13-U19","Build-up, Progression","20 min"),
("Position Game 4v4 +3","Position Game","Sí","11","U13-U19","Possession","12 min"),
("Position Game Attacking Mid Third","Game","Sí","12","U11-U19","Progression, Breaking lines","20 min"),
]
IMGS = ['1v1-competition', 'directional-rondo', 'defensive-line-work', 'pass-and-move-profiles', '1v3-situation-attacking-third', 'possession-7v5-switch-to-progress', 'aerial-reception-ross', 'situation-u13-7v5', 'mirror-1v1-defense', 'game-7v7-break-the-line', 'pass-and-move-squares', 'technical-aerial', 'build-from-the-back', '4v4-plus-4-overloads', 'attacking-the-mid-third-situation', 'build-up-u11-red-situation', '3v2-attacking-mid-third', 'game-7v7-build-up', 'build-up-8v6', '7v4-finishing-rondo', '4v4-attacking-3rd', 'u11-red-attacking-situation', 'individual-defense-game', 'breaking-the-line-3v2-plus-1', 'lateral-cross-activity', 'pass-and-move-attack-space', 'possession-8v5', 'double-area', '7v7-compact-defending-game', 'rondo-transition-to-8v4', 'situation-build-up-with-st', 'possession-5v5-plus-3', '5v5-compact-defending', '6v6-small-sided', 'aerial-reception-alex', '5v4-compact-defending', 'break-the-line-4v2', 'finishing-rondo-5v4-plus-2', '3v3-finishing', '5-team-rondo', 'conditional-rondo', 'directional-rondo-2', 'penetrating-pass-rondo', 'positional-rondo-5v2', 'positional-rondo', 'rondo-4v1', 'rondo-4v2', 'transfer-and-score-rondo', 'transitional-rondo', '3-team-4v2-rondo', '4-team-fitness-rondo', '4-2-3-1-rondo', '7v4-rondo', 'breakout-finish-rondo', 'finishing-rondo', 'mannequin-rondo', 'overloads-directional-rondo', 'progressive-rondo', 'switching-play-fitness-rondos', '1v1-plus-4', '2v2-lateral-cross-and-counter', '2v2-overloads', '3-team-possession-6v3', '3-team-possession-breaking-the-line', '3v1-possession-transfers', '3v2-build-up', '3v3-plus-2-creating-opportunities-central', '4v2-build-up', '4v4-plus-3-finishing', '4v4-plus-3-positional-possession', '5v5-plus-2-possession-game', 'breaking-lines-position-game', 'build-up-center-midfields', 'position-game-4v4-plus-3', 'position-game-attacking-mid-third']
H=["Ejercicio","Categoría","Imagen","Descripción","Vídeo (link)","Visible","Jugadores","Edad","Objetivo","Espacio","Material","Duración"]
def csv_text():
    o=io.StringIO(); w=csv.writer(o,quoting=csv.QUOTE_ALL); w.writerow(H)
    for (n,c,v,p,a,ob,d),im in zip(ROWS,IMGS): w.writerow([n,c,im+".jpg","","",v,p,a,ob,"","",d])
    return o.getvalue()
SE='"Edad","Semana","Fecha inicio","Título","Objetivo","Ejercicio 1","Visible"\n'
# The drill options bundled with the site on 15 Dec (unchanged until 20 Dec, before block 5 refreshed the copy).
import subprocess as _sp, os as _os
BUNDLE=_sp.run(['git','show','c180ad6^:match-observation-data.js'],capture_output=True,text=True,cwd=_os.path.join(_os.path.dirname(_os.path.abspath(__file__)),'..','..')).stdout
def route(page):
    page.route('**/fonts.g*/**',lambda r: r.abort())
    page.route('**/match-observation-data.js*',lambda r: r.fulfill(status=200,content_type='application/javascript',body=BUNDLE))
    body=csv_text()
    page.route('**/docs.google.com/**',lambda r: r.fulfill(status=200,content_type="text/csv",body=SE if "Sesiones" in r.request.url else body))
