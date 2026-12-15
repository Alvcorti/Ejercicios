import csv, io
EJ_H=["Ejercicio","Categoría","Imagen","Descripción","Vídeo","Visible","Jugadores","Edad","Objetivo","Espacio","Material","Duración"]
EJ=[
 ["Rondo 4v2","Rondo","rondo-4v2.jpg","Keep the ball.\n\nCoaching Points:\n- Open body\n- Scan","", "Sí","6","U9-U19","Possession","12x12","Cones","10 min"],
 ["Positional Rondo","Rondo","positional-rondo.jpg","Rondo with central players.","","Sí","9","U11-U19","Possession, Breaking lines","20x20","Cones","12 min"],
 ["Pass and Move Squares","Technical","pass-and-move-squares.jpg","Pass and move.","","Sí","12+","All","Passing & receiving","20x20","Cones","10 min"],
 ["1v1 Competition","Technical","1v1-competition.jpg","1v1 lanes.","","Sí","4-12","All","1v1, Dribbling","10x20","Cones","10 min"],
 ["Possession 8v5","Possession Game","possession-8v5.jpg","8v5.","","Sí","13","U11-U19","Possession","30x30","Bibs","15 min"],
 ["5v5 +2 Possession Game","Possession Game","5v5-plus-2-possession-game.jpg","5v5+2.","","Sí","12","U11-U19","Possession, Transition","30x25","Bibs","15 min"],
 ["Build Up 9v9 Situation","Situation Game","build-up-u11-red-situation.jpg","Build up.","","Sí","12","U11-U12","Build-up","Half field","Goals","20 min"],
 ["3v2 Build Up","Situation Game","3v2-build-up.jpg","3v2.","","Sí","12","U11-U19","Build-up","30x25","Mini-goals","15 min"],
 ["2v2 Overloads","Game","2v2-overloads.jpg","2v2.","","Sí","8","U9-U19","Creating chances, Pressing","20x30","Mini-goals","12 min"],
 ["6v6 Small Sided","Possession Game","6v6-small-sided.jpg","6v6.","","Sí","12","U9-U19","Possession, Transition","40x30","Mini-goals","15 min"],
 ["Game 7v7 Build Up","Game","game-7v7-build-up.jpg","7v7.","","Sí","14","U9-U10","Build-up","Half field","Goals","20 min"],
 ["4v2 Build Up","Game","4v2-build-up.jpg","4v2.","","Sí","10","U9-U19","Build-up, Breaking lines","30x20","Mini-goals","15 min"],
 ["Hidden Drill","Game","rondo-4v2.jpg","x","","No","6","All","Build-up","","","10 min"],
]
SE_H=["Edad","Semana","Fecha inicio","Título","Objetivo","Ejercicio 1","Ejercicio 2","Ejercicio 3","Ejercicio 4","Ejercicio 5","Notas","Visible"]
SE=[
 ["U11-U12","1","2026-11-30","Week one possession","Possession","Rondo 4v2","Possession 8v5","","","","","Sí"],
 ["U11-U12","2","2026-12-07","Building out from the back","Build-up","Rondo 4v2","3v2 Build Up","Build Up 9v9 Situation","","","Notes for coaches","Sí"],
]
def csvtext(h,rows):
    o=io.StringIO(); csv.writer(o,quoting=csv.QUOTE_ALL).writerows([h]+rows); return o.getvalue()
EJ_CSV=csvtext(EJ_H,EJ); SE_CSV=csvtext(SE_H,SE)
def route(page):
    page.route('**/fonts.g*/**',lambda r: r.abort())
    def h(r):
        u=r.request.url
        r.fulfill(status=200,content_type="text/csv",body=SE_CSV if "Sesiones" in u else EJ_CSV)
    page.route('**/docs.google.com/**',h)
