from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from pypdf import PdfReader
import pdfplumber
import os
import sys
os.chdir(Path(__file__).resolve().parent.parent)
ART=Path(sys.argv[1]) if len(sys.argv)>1 else Path("dist/art")
ink='#173732'
sub='#364d48'
accent='#974128'
thin='#697c74'
W,H=A4
file='docs/print-mat.pdf'
c=canvas.Canvas(file,pagesize=A4,pageCompression=1,invariant=True)
c.setTitle('PiecePair / Print mat EN + IT')
c.setAuthor('FramY2')
c.setSubject('Printable A4 matching grid for tabletop game libraries, in English and Italian')
def line(x,y,x2,y2,stroke=thin,w=.6):
 c.setLineWidth(w);c.setStrokeColor(HexColor(stroke));c.line(x*mm,H-y*mm,x2*mm,H-y2*mm)
def rect(x,y,w,h,fill):
 c.setFillColor(HexColor(fill));c.rect(x*mm,H-(y+h)*mm,w*mm,h*mm,stroke=0,fill=1)
def put(x,y,txt,font='Helvetica',size=10,col=ink,align='l',maxw=186):
 width=pdfmetrics.stringWidth(txt,font,size)/mm
 assert width < maxw+.2,(txt,width,maxw)
 if align=='r':x-=width
 if align=='c':x-=width/2
 assert x>=8 and x+width<=202,(txt,x,width)
 c.setFont(font,size);c.setFillColor(HexColor(col));c.drawString(x*mm,H-y*mm,txt)
for it in [False,True]:
 label=lambda en,ita:ita if it else en
 rect(13,11.4,3.8,3.8,ink)
 rect(17.6,11.4,3.8,1.5,accent)
 rect(17.6,13.7,1.5,1.5,ink)
 put(24,14.8,label('PIECEPAIR  /  LOST & FOUND','PIECEPAIR  /  OGGETTI RITROVATI'),'Courier-Bold',9.4)
 put(197,14.8,label('A4    EN    1 / 2','A4    IT    2 / 2'),'Courier-Bold',9,ink,'r')
 put(13,27.8,label('Where does this piece go?','A che gioco appartiene?'),'Times-Bold',23.8,maxw=131)
 put(153,22.4,label('BATCH','LOTTO'),'Courier-Bold',8.8,accent)
 line(153,28.5,197,28.5,ink,.8)
 put(13,36.1,label('Place one piece (up to 34 mm) in the center of each square. Keep the labels visible.','Centra un pezzo (max 34 mm) in ogni casella. Lascia visibili le sigle.'),'Helvetica',10.3,sub)
 put(13,42.1,label('Take a photo from above, flip the pieces in place and take a second photo.','Fotografa il foglio dall’alto. Gira ogni pezzo nella sua casella e scatta di nuovo.'),'Helvetica',10.3,sub)
 # Orientation cues outside the working area.
 for mx in [13,197]:
  for my in [53,237]:rect(mx-2.5,my-2.5,5,5,'#101310')
 put(20,49.5,label('TOP LEFT','ALTO A SINISTRA'),'Courier-Bold',8.4)
 put(190,49.5,label('KEEP THE SHEET UPRIGHT','MANTIENI IL FOGLIO ORIENTATO COSÌ'),'Courier-Bold',8.4,ink,'r')
 top=53;cell=46
 for i in range(5):
  edge=i in (0,4)
  line(13+i*cell,top,13+i*cell,top+cell*4,ink if edge else thin,1.15 if edge else .76)
  line(13,top+i*cell,197,top+i*cell,ink if edge else thin,1.15 if edge else .76)
 for row,letter in enumerate('ABCD'):
  for col in range(4):
   x=13+col*cell;y=top+row*cell
   put(x+3.45,y+5.25,letter+str(col+1),'Courier-Bold',10)
 put(13,246.5,label('ONE CODE FOR BOTH SIDES','UNA SIGLA PER ENTRAMBI I LATI'),'Courier-Bold',10.1,accent)
 put(13,253.4,label('Keep both photos together. Label each reply with the square, game title and shelf code.','Tieni unite le foto. Per ogni risposta indica casella, titolo del gioco e scaffale.'),'Helvetica',10.1,ink)
 put(13,260,label('Example    B2  /  Moon Market  /  Shelf 07','Esempio    B2  /  Mercato lunare  /  Scaffale 07'),'Helvetica-Bold',10.5)
 put(13,266.4,label('Check that all four black squares are in each photo.','Verifica che i quattro quadratini neri siano visibili in entrambe le foto.'),'Helvetica',10.3,sub)
 line(13,272,197,272,thin)
 put(13,281,label('Print this page at 100%. The line on the right should measure 30 mm.','Stampa questa pagina al 100%. La linea a destra deve misurare 30 mm.'),'Helvetica',9,sub,maxw=150)
 line(167,280,197,280,ink,1.1);line(167,278.5,167,281.5,ink,1);line(197,278.5,197,281.5,ink,1)
 c.showPage()
c.save()
p=PdfReader(file)
assert len(p.pages)==2
with pdfplumber.open(file) as pdf:
 for n,page in enumerate(p.pages):
  text=page.extract_text()
  assert all(text.splitlines().count(ch+str(num))==1 for ch in 'ABCD' for num in range(1,5))
  assert len(pdf.pages[n].extract_words())>=70
  assert abs(float(page.mediabox.width)/mm-210)<0.01
  assert abs(float(page.mediabox.height)/mm-297)<0.01
  print("A4 mat",n+1,len(pdf.pages[n].extract_words()),"words")

# Each double-length rectangle folds into a two-sided 32 mm piece.
file='docs/practice-tokens.pdf'
c=canvas.Canvas(file,pagesize=A4,pageCompression=1,invariant=True)
c.setTitle('PiecePair / Practice tokens')
c.setAuthor('FramY2')
c.setSubject('Twelve original paper pieces for an offline trial')
rect(13,11.4,3.8,3.8,ink)
rect(17.6,11.4,3.8,1.5,accent)
rect(17.6,13.7,1.5,1.5,ink)
put(24,14.8,'PIECEPAIR  /  PRACTICE SET','Courier-Bold',9.4)
put(197,14.8,'A4    EN + IT','Courier-Bold',9,ink,'r')
put(13,26.8,'12 practice pieces','Times-Bold',24,ink)
put(197,26,'12 gettoni di prova','Times-Italic',15,accent,'r')
put(13,35,'Print at 100%. Cut around each strip. Fold along the dashed line with both pictures facing out.','Helvetica',10.2,sub)
put(13,41,'Stampa al 100%. Ritaglia le strisce. Piega sul tratteggio lasciando le immagini all’esterno.','Helvetica',10.2,sub)
line(13,46,197,46,thin,.55)
ids=['A1','A2','A3','B1','B2','B3','B4','C1','C2','C3','D2','D4']
for n,code in enumerate(ids):
 row=n%6
 x=24 if n<6 else 122
 y=52+36*row
 put(x-2.7,y+6,code,'Courier-Bold',11,ink,'r',10)
 for side in [0,1]:
  path=ART/(code+('-back' if side else '')+'.png')
  c.drawImage(str(path),(x+side*32)*mm,H-(y+32)*mm,32*mm,32*mm,mask='auto')
 c.setStrokeColor(HexColor('#62756e'));c.setLineWidth(.48)
 c.rect(x*mm,H-(y+32)*mm,64*mm,32*mm,stroke=1,fill=0)
 c.setDash(2.4,3)
 line(x+32,y,x+32,y+32,thin,.55)
 c.setDash()
line(13,270,197,270,thin,.55)
put(13,276,'To recreate the demo, use the codes beside the strips to position the pieces on the printed mat.','Helvetica',9.4)
put(13,281,'Per ricreare la demo, posiziona i pezzi sulla griglia seguendo i codici a fianco delle strisce.','Helvetica',9.4)
c.showPage()
c.save()
p=PdfReader(file)
assert len(p.pages)==1
text=p.pages[0].extract_text()
assert all(text.splitlines().count(code)==1 for code in ids)
with pdfplumber.open(file) as pdf:
 assert len(pdf.pages[0].images)==24
 print("Practice pieces",len(pdf.pages[0].images),"sides")
