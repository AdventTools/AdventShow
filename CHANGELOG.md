# Changelog — AdventShow

## v1.8.2 (27 Decembrie 2026)

### Modificări
- Marcajele de sincronizare foarte vechi, salvate pe calculator înainte de versiunea 1.6.16 și netrimise niciodată, nu mai trec înaintea celor publicate: imnul pornește pe marcajele bune, cu introducerea la pian.
- Parola de administrare e păstrată acum pe calculator într-o formă care nu mai poate fi ghicită înapoi, iar parola universală din versiunile vechi nu mai deschide nimic. Parola dumneavoastră rămâne aceeași; dacă o uitați, se resetează ca până acum, prin „Am uitat parola”.

---

## Nepublicat

- Ecranele sunt recunoscute după ele însele, nu după ordinea dată de Windows: când Windows amestecă ordinea monitoarelor, proiecția rămâne pe ecranul ales și fereastra dumneavoastră pe ecranul ei. În Setări → Ecran și text fiecare ecran poate primi o etichetă („Proiector sala”), care rămâne și după repornire sau actualizare; „Arată etichetele” o afișează 3 secunde pe fiecare monitor. Dacă ecranul ales nu e conectat, proiecția îl așteaptă, iar caseta din stânga spune care lipsește.
- Setările sunt reorganizate pe pagini clare: Ecran și text, Fundal, Sunet, Aplicația, Biserica, plus Despre și Ajutor. Fiecare pagină are carduri cu câte o setare pe rând, explicația sub nume și butonul în dreapta; tema, limba și canalul de actualizare se aleg dintr-un comutator, iar ieșirea sunetului dintr-o listă.
- Jos în fereastra principală apare o bară cu tastele care merg în acel moment: altele când căutați, când e un imn sau un verset pe ecran, la Video sau la Anunțuri. Se poate ascunde din Setări → Aplicația.
- În Setări, paginile Ecran și text și Fundal arată sus cum iese proiecția pe ecranul mare, cu un imn sau un verset la alegere; se schimbă pe loc când modificați culori, fonturi, mărimea textului sau fundalul.
- Setările se pot salva într-un fișier și încărca pe alt calculator (Setări → Biserica → Copie de siguranță): culorile, fonturile, mărimile, fundalurile cu imaginile lor, volumul acompaniamentului, tema, limba și datele bisericii. Ecranele, ieșirea sunetului și parola rămân cele ale fiecărui calculator; dacă lipsește un videoclip de fundal, aplicația spune care și păstrează fundalul de până atunci.
- Anunțurile importante de la autori stau pe ecran cât au cerut autorii înainte să apară „Am citit”: până acum timpul se oprea la 10 minute și, după fiecare verificare a mesajelor, unele secunde se numărau de două ori. Un astfel de anunț dispare singur la două săptămâni după ce a apărut prima oară, chiar dacă timpul cerut nu s-a împlinit.
- La Anunțuri → Prezentare, fiecare casetă (text sau imagine) poate avea un efect: Puls, Apare încet, Plutește sau Clipește rar, cu viteza (lent, normal, rapid) și cât de tare se vede (puțin, mediu, mult), alese din bara editorului. Pulsul dintr-un PowerPoint importat se păstrează, iar alte animații de intrare devin „Apare încet”. Fundalul „Fără fundal” lasă doar textul și imaginile peste fundalul aplicației (imagine sau video), iar imaginile PNG își păstrează transparența; alegerea rămâne salvată în șablon.
- Șablon nou, „Închideți telefoanele”, cu semnul de telefon interzis care pulsează peste fundalul bisericii. Se poate modifica, duplica sau șterge; un șablon implicit șters sau schimbat nu mai revine la repornire și nici la actualizare.
- Previzualizarea prezentării din Anunțuri arată textul la mărimea de pe ecran; până acum îl arăta cu aproape o treime mai mare.

---

## v1.8.1 (26 Decembrie 2026)

### Modificări
- Un imn trimis autorilor care ajunsese deja la ei nu mai e trimis încă o dată când serverul pierde altul din același lot; nici imnurile fără text nu mai pleacă.
- AdventShow are o iconiță nouă, proprie: lumina unui proiector care ajunge pe ecran. O vedeți pe desktop, în bara de jos, în meniul de aplicații și în pagina „Despre”.
- În engleză, și bara de jos din timpul proiecției scrie „Verse 1”, „Chorus”, ca previzualizarea (rămăsese „Strofa 1”, „Refren”).

---

## v1.8.0 (25 Decembrie 2026)

### Modificări
- Când un imn trimis din „Imnurile mele” intră în colecția oficială, caseta de sub colecții îți spune unde îl găsești (de exemplu „Tineret #048”). Până acum copia ta dispărea fără niciun mesaj.
- Un imn trimis autorilor nu mai e socotit trimis dacă nu a ajuns la ei (de exemplu, unul foarte lung); se trimite din nou.
- Pe Windows, actualizarea își verifică semnătura înainte să se instaleze, deci se instalează doar un installer semnat de noi.
- La o instalare nouă, caseta de sub colecții nu mai cere alegeri la opt imnuri din Imnuri Speciale („Ai varianta ta la imnul ăsta”), deși nimeni nu le schimbase; „Trec pe varianta oficială” ar fi pus acolo un text mai vechi. Unde mesajele au apărut deja, dispar singure.
- În engleză, căutarea după număr și etichetele strofelor din previzualizare („Verse 1”, „Chorus”) sunt acum traduse.
- La Anunțuri → Text simplu, previzualizarea folosește aceeași mărime și același font ca ecranul din sală, deci rândurile se rup în aceleași locuri.
- Pagina „Despre” e la zi: 1.345 de imnuri în șapte colecții (cu Imnuri Speciale), Biblia în engleză și tabul Anunțuri.
- Imnuri Creștine 245 și 483: scos punctul rămas după semnul exclamării („vei gusta!”, „Vine Isus în curând!”).

---

## v1.7.4 (21 Noiembrie 2026)

### Modificări
- Toate cântările din Amicus, Companioni, Exploratori, Licurici și Tineret au fost citite cu partitura din carte, iar 123 au fost corectate: cuvinte citite greșit, versuri și strofe care lipseau (Exploratori 131, Licurici 85), strofe puse în altă ordine (Exploratori 15), refrenul altui imn (Tineret 12), refrenul de final al lui Amicus 8, strofele lui Licurici 78 („Blu, cip, mu”) și titluri scrise cum sunt în carte. Amicus 36 („La hotar de veșnicii”) are acum textul lui adevărat, nu pe al altui imn.
- Imnuri Speciale are un imn nou, nr. 20 („Nu este munte prea nalt”), iar Imnuri Creștine 792 și 860 au textul corectat.
- Tastele + și − (sau A−/A+) măresc sau micșorează textul doar pentru imnul de pe ecran; la imnul următor textul revine la mărimea obișnuită. La Biblie, schimbarea ține până închizi proiecția. Înainte, o apăsare din greșeală rămânea pentru totdeauna, la toate imnurile.
- Mărimea obișnuită se alege în Setări și se arată acum față de normal (100%). Dacă e alta decât cea normală, bara de jos o spune clar în timpul proiecției, cu butonul „Pune 100%”. După trei imnuri mărite sau micșorate la fel, bara îți propune să păstrezi mărimea pentru toate imnurile.
- Butonul „de rezolvat” din bara de sus nu mai există: tot ce te așteaptă apare în caseta din stânga, sub colecții, câte un mesaj pe rând — alegerile la imnurile tale, răspunsurile autorilor, ce s-a hotărât cu corecturile tale, noutățile și imnurile aduse din PowerPoint încă necitite. Imnurile la care ai de ales au un punct albastru în listă. Unealta pentru YouTube se actualizează din tabul Video, la „Link YouTube”.
- Răspunsurile și noutățile de la autori ajung în cel mult o jumătate de oră cât aplicația e deschisă, nu doar la pornire. „Mesajele mele” din Setări arată istoricul fără să marcheze ceva drept citit.
- O corectură acceptată de autori apărea cu textul „nu a fost preluată”; acum scrie corect că a fost preluată.
- Ajutorul spunea că săgețile sus/jos schimbă mărimea textului; le schimbă tastele + și −, iar săgețile schimbă strofa.

---

## v1.7.3 (08 Noiembrie 2026)

### Modificări
- La Video, fiecare clip din listă are acum o imagine și durata, ca să recunoști repede ce urmează. Apar singure, și la clipurile adăugate mai demult; în timpul proiecției aplicația așteaptă, ca să nu încarce calculatorul.
- Eticheta unui clip se schimbă din creionul de lângă titlu: clic, scrii, Enter. La YouTube pornește de la titlul de acolo. O etichetă goală nu se mai salvează, iar Esc renunță la modificare, fără să oprească proiecția.
- Bara de nivel a sunetului de la Video arată corect: e verde la volum mic și ajunge la roșu doar când sunetul chiar e tare.

---

## v1.7.2 (07 Noiembrie 2026)

### Modificări
- Răspunsurile autorilor la problemele și sugestiile trimise apar acum la vedere, într-o casetă sub colecțiile de imnuri, împreună cu anunțurile generale de la AdventShow: un mesaj deschis, celelalte în teanc („1/3”), cu întrebarea trimisă alături, ca oricine stă la calculator să știe despre ce e vorba. Anunțurile importante pot fi închise după ce au stat puțin pe ecran. În timpul proiecției caseta se strânge la un rând.
- Pentru cei care sincronizează imnurile: imnurile din lista de lucru pot veni cu marcajele calculate, ca punct de plecare de verificat și corectat.
- Recuperarea parolei e mai simplă: fereastra ține minte cererea trimisă și nu se mai închide din greșeală, iar după ce autorii aprobă cererea, aplicația se deblochează singură, fără cod dictat la telefon (codul rămâne ca rezervă).
- În Setări → Despre apare identitatea calculatorului, care se copiază cu un clic: după ea autorii găsesc calculatorul când îi scrieți.
- Lista de imnuri desenează doar rândurile care se văd: aplicația folosește mai puțină memorie și se mișcă mai repede pe calculatoarele mai slabe.
- Pentru cei care sincronizează imnurile: după ce marchezi începutul ultimei strofe, linia de final se pune singură la capătul înregistrării.
- Pe Windows, curățenia certificatului vechi nu se mai oprește când sistemul refuză ștergerea fără drepturi de administrator: cere acordul o singură dată și, dacă nu reușește, reîncearcă abia peste o lună.
- Versetele biblice au acum aceeași mărime peste tot, oricât de scurt sau de lung e versetul și din orice carte e: textul nu mai sare între pasaje. Tastele + și − schimbă mărimea pentru toată Biblia; doar versetele foarte lungi se micșorează cât să încapă pe ecran.

---

## v1.7.1 (07 Noiembrie 2026)

### Modificări
- Pentru cei care sincronizează imnurile: meniul nu se mai închide singur când tragi ultima linie până la capăt și dai drumul mouse-ului în afara undei; linia se poate trage și peste margine.
- Ascultarea nu se mai oprește singură după câteva secunde. Un clic lângă o linie mută doar ascultarea, fără să miște linia.
- „Salvează” și „Exportă tot” stau acum sus, lângă „Ascultă”, iar „Salvează” se colorează cât ai ceva nesalvat.
- Lista imnurilor cerute pornește pe „Nefăcute de nimeni”.

---

## v1.7.0 (07 Noiembrie 2026)

### Modificări
- La imnurile cu interludiu de pian între strofe, strofa următoare apare cu câteva secunde înainte să înceapă cântarea ei, nu înainte să se termine strofa de acum: textul rămâne pe ecran până s-a cântat tot.
- Pentru cei care sincronizează imnurile: se marchează clipa în care începe fiecare strofă (iar la final, când s-a terminat cântarea). Cât asculți, vezi versurile: strofa care se cântă, cu tot textul, plus cea dinainte și cea de după. Unde lipsește preludiul, îl cere primul, sus, cu butonul mare.
- O trecere greșită se repară dintr-un clic: fiecare trecere are butonul ei (verde = trecută, galben = cea mai apropiată de ce asculți, gri = urmează). Asculți și apeși pe butonul ei exact când auzi trecerea, sau Enter pentru cea galbenă; ▶ de lângă ea o ascultă de la 3 secunde înainte, iar „Anulează ultima mutare” (sau ⌘Z) repară un clic greșit.
- Cât e deschis meniul de sincronizare, tastele lui nu mai ajung la ecranul principal: Enter nu mai proiectează imnul pregătit, iar Space și săgețile nu mai schimbă strofele proiecției.
- În lista imnurilor cerute de noi alegi ce vezi: nefăcute de tine (așa pornește), nefăcute de nimeni sau toate; cele făcute deja de altcineva au semn.
- Mărirea undei merge ca în programele de sunet: tragi peste o bucată din bara de jos ca s-o mărești, dublu clic arată iar tot imnul, iar cât e mărită apare butonul „Arată tot imnul”. Și ciupitul pe trackpad mărește și micșorează.
- Textele mici de ajutor (în editorul de imnuri, în Setări, în meniul de sincronizare) au din nou mărimea potrivită.
- Actualizată o unealtă folosită la construirea aplicației, care avea o problemă de securitate (nu ajungea în aplicația instalată).

---

## v1.6.18 (07 Noiembrie 2026)

### Modificări
- Pentru cei care sincronizează imnurile: marcajele salvate pleacă în hangar imediat, nu abia după repornirea aplicației, iar imnul trece din „de făcut” în „trimis de tine”.

---

## v1.6.17 (07 Noiembrie 2026)

### Modificări
- Când imnul nu e încă pe ecran, butonul de acompaniament îl și proiectează: „Proiectează cu acompaniament sincronizat” (sau „Proiectează cu acompaniament”) pune imnul pe ecran și pornește acompaniamentul dintr-o singură apăsare. „Doar acompaniamentul” pornește doar sunetul, fără proiecție. Butoanele au aceleași iconițe ca în lista de imnuri, iar cât cântă scrie MERGE SINGUR, AI PRELUAT sau DOAR ACOMPANIAMENT.

---

## v1.6.16 (07 Noiembrie 2026)

### Modificări
- La imnurile care merg singure, butonul „Cântă singur” arată altfel decât cel de acompaniament simplu, iar butonul mic de lângă el se cheamă acum „Doar muzica”. Cât cântă, butonul și bara de proiecție spun cu litere mari ce se întâmplă: MERGE SINGUR, AI PRELUAT sau DOAR MUZICA.
- Dacă schimbi strofa în timpul unui imn care merge singur, comanda trece la tine și programul nu te mai împinge înapoi, nici când apeși tastele pe fereastra de proiecție.
- La imnurile la care pianul cântă mai puțin sau mai mult decât textul, aplicația spune dinainte ce urmează: un semn în lista de imnuri și o frază sub butoane, de exemplu „Pianul cântă 3 strofe din 4. După strofa 3, strofele le schimbi tu.”
- Un imn al cărui text s-a schimbat față de cel după care s-a făcut sincronizarea (o strofă adăugată sau împărțită pe două ecrane) nu mai merge singur, ca să nu schimbe strofele la momentul greșit.
- Pentru cei care sincronizează imnurile: se marchează și sfârșitul preludiului, ca prima strofă să apară exact înainte să înceapă cântarea; instrucțiunile sunt pas cu pas; cu parola de marcator, munca pleacă în hangar, iar imnurile cerute de noi apar primele, ca urgente. Marcajele salvate se folosesc imediat, fără să alegi alt imn.

---

## v1.6.15 (25 Octombrie 2026)

### Modificări
- Imnurile ies mai mari pe ecran, mai ales cele cu rânduri lungi: textul se întinde acum pe lățime până aproape de margini, păstrând o margine liberă, cu orice font ales. Mărimea rămâne aceeași pe toate strofele și pe refren, și când apeși **+**.
- Strofele prea lungi pentru un ecran se arată pe două slide-uri („Strofa 1 (continuare)”), cu refrenul după a doua parte, iar textul iese mai mare. În editor, un rând „---” într-o strofă o împarte. Versurile repetate se scriu scurt: [: … :] pentru de două ori, [: … :] ×3 pentru mai multe.
- Când alegi altă colecție, cursorul rămâne în căutare: numărul scris rămâne marcat și arată imnul cu același număr din noua colecție, iar dacă tastezi alt număr, îl înlocuiește. Căsuța în care scrii are acum un chenar colorat, ca să se vadă de departe unde ajunge ce tastezi.
- La importul din PowerPoint, imnurile care există deja în colecțiile oficiale nu se mai adaugă în „Imnurile mele”; aplicația spune unde le găsești.
- Texte corectate în 266 de imnuri, unele după propunerile trimise de biserici: greșeli de scriere, diacritice lipsă, versuri lipite pe același rând, resturi de import („. ”, „R .”, „continuare1.”, titlul repetat ca ultimă strofă). „Culorile mântuirii” (Amicus 24) e refăcut după partitură, iar „Cântă inimă, cântecul tău frumos” (Imnuri Speciale 18) are acum diacritice. Repetările se scriu peste tot la fel: [: … :]. Imnurile pe care le-ai modificat tu rămân cum le-ai lăsat.
- **Tastele s-au schimbat:** în timpul proiecției, toate săgețile (și Page Up / Page Down, Space) trec la strofa sau versetul următor ori anterior, așa că merge orice telecomandă de prezentare. Textul se mărește și se micșorează acum cu tastele **+** și **−**.
- Strofele lungi ies mai mari pe ecran: textul folosește aproape toată înălțimea, iar rândurile sunt puțin mai apropiate.
- Poți alege fontul pentru imnuri și pentru versete, în Setări → Proiecție; „implicit", de lângă nume, îl readuce pe cel obișnuit.
- Un imn nou primește singur următorul număr liber din „Imnurile mele". Îl poți schimba, dar aplicația nu te lasă să salvezi peste un imn care are deja numărul acela.
- La descărcările de pe YouTube poți bifa „Doar audio": fișierul vine fără imagine și se descarcă mult mai repede.
- Cuvintele cu cratimă („S-au", „Domnu-n") nu se mai rup la capăt de rând.
- Ceasul cu secunde nu mai iese din ecran în laterale.
- Anunțul scris nu se mai pierde când treci pe altă rubrică și revii.
- Numărul de lângă „Imnurile mele" se actualizează imediat când un imn al tău e acceptat în colecția oficială.
- Pe Windows, aplicația scoate un certificat vechi rămas de la versiunile din primăvară, care nu mai era sigur; unde Windows cere drepturi de administrator, aplicația întreabă întâi.
- Reparații de securitate la motorul aplicației.

---

## v1.6.13 (11 Octombrie 2026)

### Modificări
- Aplicația rulează pe o versiune nouă a motorului ei, cu reparațiile de securitate la zi. Pe Mac cere macOS 12 (Monterey) sau mai nou; pe Windows, ca până acum, Windows 10 sau 11.
- Pachet separat pentru Mac-urile cu procesor Intel; până acum exista doar varianta pentru procesoarele Apple (M1 și mai noi).
- Pachetul de instalare e mai curat: am scos fișiere care nu erau folosite.
- Aplicația trimite autorilor și date tehnice despre calculator (sistemul, procesorul, memoria, ecranele), fără nume și fără fișiere, ca să știm pe ce calculatoare rulează înainte de a cere un sistem mai nou.

---

## v1.6.12 (11 Octombrie 2026)

### Modificări
- Îmbunătățiri vizuale.

---

## v1.6.11 (11 Octombrie 2026)

### Modificări
- Iconițele de acompaniament din lista de imnuri sunt mai mari și mai clare: nor cu săgeată = de descărcat, notă = descărcat, notă cu rânduri de text = sincronizat cu versurile. Imnurile fără acompaniament nu mai au niciun semn.
- Butonul de descărcare scrie acum „Descarcă acompaniamentul”, cu același nor ca în listă.

---

## v1.6.10 (10 Octombrie 2026)

### Modificări
- Iconițele de acompaniament din lista de imnuri sunt acum toate note muzicale, în același gri: notă tăiată = fără acompaniament, notă cu săgeată = de descărcat, notă = descărcat, notă cu rânduri de text = sincronizat cu versurile.

---

## v1.6.9 (10 Octombrie 2026)

### Modificări
- Imnurile cu refrene diferite de la o strofă la alta se proiectează corect: după fiecare strofă apare refrenul ei. Înainte se repeta mereu primul refren (de exemplu la „Printre nori de osanale", unde fiecare refren se încheie altfel). Un refren scris o singură dată se repetă în continuare după toate strofele.
- În lista de imnuri, iconița din dreptul numărului arată starea acompaniamentului: fără acompaniament, de descărcat, descărcat, sau descărcat și sincronizat cu versurile. Semnul de acompaniament nu mai apare greșit la imnurile din alte colecții care au același număr cu unul din „Imnuri Creștine".
- La pornire și după fereastra „Ce e nou", cursorul e direct în căutarea de imnuri: poți scrie numărul imediat.
- La „Tineret", „Din zori de zi" și „De la stânci" au strofele și refrenul la locul lor.

---

## v1.6.8 (10 Octombrie 2026)

### Modificări
- „Ce e nou", după o actualizare, arată versiunea la care ai ajuns și toate schimbările de la versiunea pe care o aveai, într-o singură listă, fără versiunile intermediare. Istoricul complet, pe versiuni, rămâne în Setări.

---

## v1.6.7 (10 Octombrie 2026)

### Modificări
- Pe Windows, instalarea unei actualizări se vede: apare o fereastră cu bara de progres, iar la final aplicația pornește singură. Înainte nu se vedea nimic, iar pe un calculator mai lent aplicația pornită de mână în timpul instalării putea rămâne cu ecranul alb. Așteaptă să pornească singură.
- Pornirea și pașii unei actualizări se notează mereu în jurnalul aplicației, chiar dacă jurnalul de depanare e oprit, ca o problemă la actualizare să poată fi înțeleasă din raportul trimis.

---

## v1.6.6 (10 Octombrie 2026)

### Modificări
- Autorii îți pot răspunde la problemele și sugestiile trimise din aplicație. Când vine un răspuns, se aprinde plicul de sus, ca la celelalte vești; îl citești acolo și apeși „Am citit".
- Tot ce ai trimis de pe calculatorul ăsta, cu starea fiecărui mesaj (primit, analizat, în lucru, rezolvat) și cu răspunsul autorilor, e în Setări, la „Legătura cu autorii" → „Mesajele mele". Apar și mesajele trimise înainte de această versiune.

---

## v1.6.5 (10 Octombrie 2026)

### Modificări
- Pe Windows, după parola de administrare sau după o întrebare de tipul „Sigur vrei să ștergi?", casetele de text nu mai rămân fără cursor. Înainte nu se mai putea scrie nicăieri până la repornirea aplicației.
- Descărcarea unui videoclip nu mai blochează calculatorul la final. Pregătirea fișierului merge mai încet, dar aplicația rămâne folosibilă, iar bara arată cât mai e, cu mesajul să nu închizi aplicația.
- Ceas: titlul și mesajul de final schimbate cât rulează numărătoarea apar pe loc pe ecran. Ultimul minut are aceeași culoare pe ecran ca în previzualizare.
- Ceas: „Vezi finalul" arată în previzualizare cum va arăta finalul, fără să proiecteze nimic. Mesajul de final se micșorează singur ca să încapă, iar în locul lui poți pune o imagine. Poți alege ca la final să nu mai apară titlul.
- Anunțuri: poți alege fontul textului, la text simplu și la prezentări.
- Setări: trimiterea de sub verset (ex: IOAN 3:16) poate fi mărită, ca să se poată nota de departe.
- Când treci la Imnuri sau la Biblia, poți scrie direct numărul sau trimiterea: cursorul e deja în căutare.
- O blocare scurtă a bazei de date (antivirus, copie de siguranță) se așteaptă, nu mai produce o eroare.
- Un raport trimis nu mai atașează jurnalul de depanare dacă acesta e mai vechi de o zi.

---

## v1.6.4 (01 Octombrie 2026)

### Modificări
- Dacă ecranul de proiecție pierde semnalul în timpul serviciului (cablu, comutator, televizor în standby), proiecția se ascunde de pe laptop și revine singură pe ecran, exact cum era, când semnalul se întoarce. Operatorul primește un mesaj scurt în ambele momente.
- Un imn oficial pe care biserica l-a corectat nu mai e înlocuit de baza livrată cu o versiune nouă a aplicației. Varianta bisericii rămâne, iar textul nostru apare ca variantă oficială pe care o poate adopta când vrea.
- Copiile imnurilor din „Imnuri Speciale" ajunse din greșeală în „Imnurile mele" se șterg singure. Se șterg doar copiile identice cu originalul; un imn scris sau modificat de biserică rămâne.
- Videoclipurile aduse de pe YouTube se descarcă la cel mult 1080p, într-un format pe care îl redă orice calculator, cu sunet stereo. Cele descărcate înainte rămân cum erau; dacă unul nu are sunet, descarcă-l din nou.
- „Instalează și repornește" apăsat în timpul proiecției nu mai închide proiecția: actualizarea se instalează după ce o oprești.
- Același PowerPoint importat a doua oară nu mai dublează imnurile. Un imn diferit pe un număr deja folosit primește următorul număr liber.
- Dacă alegi alt imn cât se descarcă acompaniamentul, muzica imnului vechi nu mai pornește singură la final.

---

## v1.6.3 (01 Octombrie 2026)

### Modificări
- O trimitere scrisă cu cratimă, ca „Geneza 1-2", deschide acum versetul 2 din capitolul 1. Înainte deschidea capitolul de la început, iar mersul din verset în verset pornea de la versetul 1.
- După ce porneai proiecția de la un verset sau o strofă aleasă, prima săgeată sărea la începutul capitolului sau al imnului. Acum merge la versetul sau strofa următoare, iar bara de jos arată din prima unde ești.
- O trimitere biblică greșită („ioan 3 61", „ps 151") primește mesajul „Nu am găsit" și nu mai schimbă nimic pe ecran. Înainte arăta versetul 1 sau lăsa textul capitolului vechi sub numele cărții noi. La cărțile cu un singur capitol, „iuda 5" deschide versetul 5.
- Trimiterea de sub verset rămâne corectă și când schimbi versetul cu săgețile din fereastra de proiecție.
- La Imnuri, Enter apăsat imediat după ce ai scris numărul pregătește imnul scris, nu pe cel din lista de dinainte. Enter în „Caută în text" pregătește primul rezultat, nu proiectează imnul rămas în previzualizare.
- Cu un imn pregătit în timpul proiecției, săgețile sus/jos merg mai departe prin listă.
- Un imn corectat în editor apare corectat și în previzualizare, fără să-l mai alegi o dată.
- Titlul unui imn nu mai iese din ecran la mărimi mari de text: se micșorează singur, ca strofele.
- Un videoclip pornit cât ceasul sau un anunț era pe ecran nu mai rămâne ascuns sub ele. Al doilea videoclip pornește la volumul arătat de cursor, nu la maximum.
- După un ceas sau un anunț, tastatura rămâne în fereastra principală când proiectezi un imn.
- Bara de actualizare nu mai rămâne la 0% dacă ai deschis și închis Setările înainte de descărcare.
- Acompaniamentul repornit imediat după oprire nu se mai stinge singur, iar închiderea automată de la finalul imnului nu mai închide ce ai pus între timp pe ecran.
- Aplicația nu mai pornește de două ori: a doua pornire aduce în față fereastra deja deschisă.
- Setările se salvează astfel încât o pană de curent să nu le poată șterge.
- La o instalare nouă, imnurile din „Imnuri Speciale" nu mai apar copiate și în „Imnurile mele".

---

## v1.6.2 (26 Septembrie 2026)

### Modificări
- Tema deschisă se poate folosi acum peste tot: textele din Setări, Ajutor, Despre, ferestrele de raportare și de răspunsuri, bara de proiecție de jos și fila Video nu mai rămân albe pe alb, iar bara de jos nu mai rămâne închisă la culoare. Accentele (LIVE, „de rezolvat", etichetele strofelor) au variante care se văd pe alb. Tema închisă a rămas neschimbată.
- Butonul „Setări" din bara de sus își cuprinde acum eticheta, care ieșea din chenar.
- În bara de proiecție, punctul pentru slide-ul de titlu se vede și când nu e cel curent.
- Pe Windows, listele care se deschid din selectoare (drop-down) nu mai au opțiunile albe pe alb — se vede toată lista, nu doar opțiunea aleasă.
- Imnurile pot avea acum și ele un fundal separat, ca Biblia (Setări → Proiecție). Fundalul general rămâne pentru ce nu are unul separat, inclusiv Ceasul și Anunțurile.

---

## v1.6.1 (26 Septembrie 2026)

### Modificări
- Corecturile și imnurile tale proprii pleacă spre autori la două zile după ultima modificare, nu după o săptămână.
- Căutarea în Biblie găsește versetul și când îl scrii din memorie: fără virgule, fără diacritice, cu cuvintele în altă ordine. Pornește singură cât scrii, caută în toată Biblia (sau doar în capitolul deschis, dacă alegi asta din rezultate) și arată cel mult 100 de rezultate.
- Căutarea în textul imnurilor ignoră la fel punctuația și găsește și fraze care trec de pe un rând pe altul.
- În timpul proiecției, un verset nou — ales din căutare, din listă sau scris ca trimitere („ps 23") — doar se pregătește, iar Enter sau „Proiectează" îl pune pe ecran. Înainte, ecranul rămânea pe versetul vechi până închideai proiecția.
- Mărimea textului aleasă cu ↑↓ sau A−/A+ se ține minte separat la Imnuri și la Biblie, și după Esc, și după repornire. Bara de jos arată mereu mărimea reală, iar ce schimbi în Setări apare imediat pe ecran.
- Bara de sus încape și pe laptopuri (14" la 125%): câmpurile de căutare nu mai sunt strivite, alegerea ecranului și a limbii interfeței s-au mutat în Setări, iar traducerea Bibliei e un buton scurt RO | EN.
- Două iconițe noi în bara de sus: gândacul, pentru a raporta o problemă, și becul, pentru o sugestie.
- Pe Windows, titlurile videoclipurilor aduse de pe YouTube își păstrează diacriticele.
- Ioan 14:6 scria „Adevărulși"; acum scrie „Adevărul și".
- Corecturile publicate de autori nu mai pot scrie niciodată în „Imnurile mele".
- Când autorii îți acceptă un imn din „Imnurile mele", primești un mesaj, iar imnul se mută singur în „Imnuri Speciale" — cu textul oficial, chiar dacă l-au corectat înainte să-l publice. Înainte ajungea abia a doua zi și rămânea la „de rezolvat", fiindcă imnurile publicate se aduceau o singură dată pe zi — acum se aduc la fiecare pornire. Un imn neacceptat rămâne la tine, fără niciun mesaj.
- O corectură a ta la un imn oficial care n-a fost acceptată îți e anunțată o dată, cu motivul; varianta ta rămâne doar pe calculatorul tău, fără nimic de ales.
- După o actualizare, aplicația îți arată ce s-a schimbat — toate versiunile peste care ai sărit, pe rând, începând cu cea mai nouă. Istoricul întreg e oricând în Setări → Despre, iar bannerul de versiune nouă arată pe scurt ce aduce, înainte de instalare.
- O dată pe zi, aplicația trimite autorilor lista imnurilor din „Imnurile mele" (număr și titlu), ca să știe și ce a fost scos de acolo, nu doar ce s-a adăugat.

---

## v1.6.0 (22 Septembrie 2026)

### Modificări
- Proiecția pe Windows nu mai rămâne uneori în spatele altor ferestre după un alt-tab — fereastra de proiecție stă acum mereu deasupra pe ecranul ei dedicat.
- Pe Windows, dacă un antivirus sau o instanță veche bloca temporar fișierul, prima pornire crăpa aplicația în loc să reîncerce — acum reîncearcă singură, iar dacă tot nu merge, arată un mesaj clar în loc să dispară.
- Pe Mac, dacă discul se umplea în timpul descărcării acompaniamentelor, aplicația crăpa repetat — acum se oprește elegant, cu un mesaj clar («Discul e plin»), și păstrează ce a apucat să descarce.
- Câmpul de parolă (la editarea unui imn, la admin, la recuperare) uneori nu primea cursorul la click pe Windows — acum reîncearcă singur până reușește.
- La Biblie: fontul nu mai sare vizibil între un verset scurt și unul lung din același pasaj — se uniformizează la fel ca la imnuri.
- Mărimea textului de proiecție se ține minte acum separat pentru Imnuri și pentru Biblie.
- Fundalul proiecției poate fi acum diferit la Biblie față de Imnuri (opțional, peste cel general).
- Interfața proprie a aplicației are acum și temă deschisă, pe lângă cea închisă (Setări → Administrare).
- Ecranul de proiecție se poate schimba acum dintr-un selector rapid, direct din bara de sus — nu doar din Setări.
- Fereastra de Setări a fost refăcută: ocupă acum tot spațiul aplicației, cu navigare pe bara laterală (4 secțiuni: Proiecție, Administrare, Despre, Ajutor) și câmpuri așezate într-un grid care se adaptează la rezoluție — mult mai puțin scroll, la orice mărime de ecran.
- Biblia World English Bible (engleză, domeniu public) — pe lângă Cornilescu, alese dintr-un selector chiar lângă căutarea din Biblie.
- Interfața aplicației e acum disponibilă și în engleză, cu un selector discret (butonul RO/EN din bara de sus). Traducerea Bibliei alese și interfața se schimbă independent una de alta — proiecția pe ecran urmează mereu Biblia aleasă, nu limba panoului de control al operatorului.

---

## v1.5.4 (21 Septembrie 2026)

### Modificări
- Acompaniamentul nu mai cânta imnul greșit la colecțiile fără înregistrări proprii (Exploratori, Licurici, Companioni, Tineret, Amicus): butonul se oferea după număr, iar un imn din altă colecție cu același număr ca unul din Imnuri Creștine împrumuta acompaniamentul acestuia. Butonul apare acum doar la Imnuri Creștine, singura colecție cu înregistrări deocamdată.

---

## v1.5.3 (21 Septembrie 2026)

### Modificări
- La proiecția din Biblie: numele cărții nu mai apare dublat («Gen Geneza 19» în loc de «Geneza 19») — nici pe bara de jos, nici pe eticheta verde LIVE, nici în previzualizare. Eticheta de sub verset arăta mereu «Strofa 0» în loc de numărul versetului — acum arată numărul corect.

---

## v1.5.2 (19 Septembrie 2026)

### Modificări
- Butonul de acompaniament spune de acum dinainte ce se întâmplă când îl apeși: «Descarcă» când imnul e doar pregătit, «Descarcă și cântă» când e deja pe ecran. Dacă te-ai răzgândit cât se descarcă — mai vorbește cineva, nu e momentul — o apăsare oprește pornirea, fără să oprească descărcarea. La imnurile pregătite de noi scrie «Cântă singur», iar alături apare a doua alegere, pentru cine vrea doar acompaniamentul și schimbă strofele cu mâna. Când înregistrarea are mai puține strofe decât are imnul în carte, ecranul nu se mai stinge la ultimul acord: îți dă comanda înapoi, ca adunarea să aibă text până la capăt. Pentru cine pregătește imnurile, meniul de administrare a devenit o masă de lucru adevărată: asculți imnul, apeși un buton la fiecare bucată terminată, iar programul știe singur care e strofă și care refren.
- Momentul în care se schimbă strofa se poate potrivi acum după cum citește adunarea ta: cât mai stă titlul la începutul cântării și cu cât înainte de sfârșitul unei strofe apare următoarea. Reglajele stau într-un meniu ascuns, care se deschide cu o combinație de taste și cere parola de administrare — tot acolo poți vedea o înregistrare desenată, cu semnele care spun unde se termină fiecare strofă. Ce alegi rămâne pe calculatorul tău și după actualizări.
- La imnul «O cântare de mărire» din Imnuri Speciale, primul rând al strofei revine la «pe Domnul la Calvar».
- Pe Windows, proiecția acoperă de acum tot al doilea ecran din prima clipă. Când televizorul și laptopul erau setate în Windows cu măriri diferite ale textului, imaginea ieșea cât un sfert de ecran, lipită în colț, și trebuia trasă cu mâna de fiecare dată. Acum aplicația verifică singură dacă a acoperit ecranul și se îndreaptă până reușește.
- La Biblie: după ce oprești proiecția și cureți previzualizarea cu Esc, alegerea altui verset din același capitol merge din nou cu Enter. Până acum trebuia să ieși pe alt capitol și să te întorci, ca să se întâmple ceva.
- Fiecare parte a aplicației își spune acum singură cum se folosește: previzualizarea goală și scurtăturile din colțul de sus arată ce e de făcut la Imnuri, la Biblie, la Video, la Ceas și la Anunțuri — nu același text peste tot, ca până acum.
- Imnurile pe care le-ai adus înapoi din PowerPoint nu mai pleacă spre autori ca „imnuri noi" dacă sunt, de fapt, imnurile noastre scrise puțin altfel — cu alt apostrof, cu sedilă în loc de virgulă sub ș și ț, cu un rând gol în plus. Se compară acum textul curățat de felul în care e scris, nu literă cu literă. Ce ai schimbat tu cu adevărat pleacă mai departe, ca până acum.

---

## v1.5.1 (16 August 2026)

### Modificări
- Fiecare imn are acum acompaniament instrumental: alegi imnul, apeși «Cântă», și se aude, chiar dacă nu e nimeni la pian. Înregistrarea se aduce singură prima dată și rămâne pe calculator; dacă în sală nu ai internet, le descarci pe toate din vreme, din Setări. La imnurile pregătite de noi, proiecția merge singură — strofele se schimbă cu trei secunde înainte să se termine de cântat cea de dinainte, ca oamenii să apuce să citească, iar la sfârșit ecranul se oprește. Cât merge singură, aplicația ți-o spune cu litere mari; la prima săgeată apăsată, comanda e a ta, iar acompaniamentul merge mai departe.

---

## v1.5.0 (09 August 2026)

### Modificări
- Imnurile aduse dintr-un PowerPoint nu mai intră nevăzute în bază: la un singur fișier se deschide direct editorul, iar la mai multe rămân marcate cu un punct portocaliu și le citești pe rând, dintr-o listă. Butonul din capul ferestrei adună acum tot ce te așteaptă — răspunsurile autorilor, imnurile de citit și unealta de YouTube rămasă în urmă — și nu mai rămâne aprins degeaba când nu mai e nimic de rezolvat. Ajutorul e scris de la capăt, ca ghid adevărat: pașii proiecției, tastele pe situații, colecțiile, importul și ce faci când ceva nu merge. La numărătoarea inversă, opțiunea a doua spune acum ce face cu adevărat — pornește imediat și se oprește la ora pe care o ceri. Dacă restaurezi o copie de siguranță mai veche, imnurile tale nu mai ajung în colecțiile oficiale, iar când o cântare de-a ta e acceptată și publicată identic, copia ta dispare singură, cu o vorbă.

---

## v1.4.3 (09 August 2026)

### Modificări
- Reparație la felul în care ajung corecturile de la autori: un imn pe care l-ai scris tu nu mai poate fi înlocuit de o intrare oficială care nimerește același număr — textul oficial se ține deoparte și alegi tu, iar dacă apare o colecție nouă, aplicația o creează în loc să sară peste ea în tăcere. Setările nu mai sunt o listă lungă prin care derulezi: fiecare reglaj stă într-un bloc cu titlu și o explicație scurtă, la fundal vezi doar ce ai ales, verificarea actualizărilor a trecut lângă alegerea canalului, iar copia de siguranță în Administrare. Importul din PowerPoint s-a mutat la butonul + din capul ferestrei, de unde alegi un fișier, mai multe sau un folder întreg. Nu e doar o mutare: importat din Setări, imnul intra în baza de date fără categorie și nu apărea în nicio listă, nici la «Toate». Acum intră în «Imnurile mele», care se și deschide ca să-l vezi, iar imnurile pierdute până acum sunt aduse acolo la prima pornire.

---

## v1.4.2 (08 August 2026)

### Modificări
- Dacă ți-ai adaptat singur un imn, varianta ta nu se mai pierde. Până acum, o corectură venită de la autori îți suprascria textul sau nu, în funcție de cât de demult îl modificaseși — o regulă pe care n-o hotărâse nimeni. Acum imnurile la care ai umblat rămân ale tale, iar când apare o variantă oficială nouă ești întrebat, cu ambele texte în față, și alegi. Singura excepție e când textul oficial chiar era greșit: atunci îl înlocuim, dar îți păstrăm varianta și îți dăm butonul de pus la loc. În antetul aplicației apare un buton cu numărul răspunsurilor care te așteaptă, ca să nu trebuiască să intri în Setări ca să afli că ți s-a răspuns.

---

## v1.4.1 (08 August 2026)

### Modificări
- Reparație la verificarea actualizărilor: dacă aveai deja instalată o versiune mai nouă decât cea publicată, aplicația îți propunea să te „actualizezi" înapoi la cea veche. Acum se oferă doar ce e într-adevăr mai nou, iar coborârea de versiune se face doar când ieși singur din canalul beta.

---

## v1.4.0 (08 August 2026)

### Modificări
- AdventShow se actualizează de acum de pe serverul nostru, nu de pe GitHub — descărcarea e la fel de simplă, dar apare în plus un canal «beta» pentru cine vrea versiunile noi cu câteva zile mai devreme, iar dacă vreodată găsim o problemă gravă putem trimite o actualizare obligatorie care NU întrerupe niciodată o proiecție în curs: se descarcă în fundal și se instalează abia după ce închizi ecranul. Din Setări poți trimite acum direct autorilor o problemă sau o sugestie, cu ultimele linii din jurnal atașate — pe care le vezi înainte să plece — iar erorile neașteptate ne ajung automat, ca să le putem repara fără să ne scrie nimeni. Imnurile pe care le adaugi tu au de-acum colecția lor, «Imnurile mele», unde nimic din ce trimitem noi nu le atinge vreodată; «Imnuri Speciale» devine colecția oficială cu imnuri din afara cărților, numerotată de autori. Vezi în sfârșit și ce s-a hotărât cu ce ai trimis: fiecare corectură primește un răspuns cu motiv, iar tu alegi dacă păstrezi varianta ta sau revii la cea oficială. Corecturile la imnuri ajung acum și fără repornirea aplicației. În carte: imnul 75 devine «Doar Tu ne ești cale-adevăr și viață» (corectură trimisă de o biserică), iar în Imnuri Speciale intră «O cântare de mărire».

---

## v1.3.14 (25 Iulie 2026)

### Modificări
- Indicatoarele de strofă de pe proiecție revin la punctele discrete de dinainte: puncte albe pentru strofe, amber pentru refren, iar strofa aflată pe ecran e o liniuță lată verde — fără numere și fără «R» afișate congregației.

---

## v1.3.13 (25 Iulie 2026)

### Modificări
- Corecturi la imnuri: strofele care lipseau la «Fii azi cu mine, Domnul meu», «Ziua cea mare e-așa de aproape» și «O, zi, popas divin» au fost adăugate la locul lor; «Zi de zi Eu te chem» și «Venim trudiți» aveau strofele pe jumătate și au acum textul complet; la «Printre nori de osanale» fiecare refren se încheie ca strofa lui, nu toate la fel; imnul 664 apare acum în ambele variante din carte — 664a pentru un singur copil, 664b pentru mai mulți; plus îndreptări la «Nu știam că și eu Te-am răstignit», «Dumnezeu e mare», «Când Dumnezeu te cheamă în lucrare» și la canoanele «Cine-nvață profeția» și «Domnu-i Păstorul meu». În aplicație, indicatoarele de strofă revin la punctele discrete, cu numărul strofei (sau R) afișat doar pe cea curentă, iar la pornire cursorul stă deja în câmpul de căutare, ca să poți tasta numărul imnului fără niciun clic.

---

## v1.3.12 (18 Iulie 2026)

### Modificări
- Ceas cu pornire programată (numără până la ora fixată sau pornește automat la o oră) și «Continuă» care reia corect din secunda unde ai oprit; monitor video în interfață care arată live ce e pe ecran, cu indicator de sunet, disponibil și lângă Ceas și Anunțuri; mesaje clare când un videoclip nu poate fi redat; badge «LIVE» în bară care arată mereu ce e pe proiector, cu oprire dintr-un click; mărire vizibilă a textului proiectat; «Realtime» redenumit «Anunțuri», cu navigare din tastatură și butoane mai clare; căutarea biblică arată ajutor la greșeli și înțelege pasaje (ex. gen 1:3-5); buton de opțiuni și «Adaugă imn» mereu la vedere; mărime reglabilă a textului din aplicație; pagină de «Ajutor» cu scurtături; și confirmări «Salvat».

---

## v1.3.11 (13 Iulie 2026)

### Modificări
- Diacritice modernizate în toate imnurile, titlurile și Biblia — sedila veche (ş/ţ) devine virgulă dedesubt (ș/ț), conform normelor Academiei Române, iar corectura ajunge automat și la instalările existente. În plus, câteva imnuri corectate: «Binecuvântă pe Domnul» și «Azi avem Mântuitor» încep acum corect cu refrenul, iar «Aleluia! Amin!» primește versurile complete.

---

## v1.3.10 (13 Iunie 2026)

### Modificări
- Realtime și Ceas rearanjate pe doua coloane, cu previzualizare mare in dreapta (nu mai stau inghesuite pe o treime de ecran); selector de fundal unic si clar, cu buton mare Imagine de pe disc; lista de sabloane curata cu meniul trei puncte; editorul cu Salveaza si Salveaza ca sablon nou, fara comutatorul de fundal redundant si fara butonul persistent Deschide editorul

---

## v1.3.9 (13 Iunie 2026)

### Modificări
- editor de prezentari Realtime refacut in stil Office (bara de formatare completa, culoare si marime font, ancorare verticala, scurtaturi), import PowerPoint mult mai fidel (aduce fundalul inclusiv pe negru, pozele si culorile), sabloane cu Salveaza/Salveaza ca/Duplica/Reseteaza la implicit si parola la salvare, text simplu cu culoare si previzualizare, fereastra principala nu mai porneste pe tot ecranul pe monitoare mari, butonul de recuperare parola apare peste tot, iar versetele biblice se dimensioneaza automat ca sa fie lizibile fara zoom

---

## v1.3.8 (12 Iunie 2026)

### Modificări
- editorul de imnuri permite acum mutarea oricărei strofe sau refren mai sus/mai jos; remediat: editorul se mai închidea și pierdea textul când o selecție cu mouse-ul se termina pe fundalul ferestrei

---

## v1.3.7 (08 Iunie 2026)

### Modificări
- remediat consumul mare de procesor pe ecranul de proiecție și procesul «AdventShow Helper» care rămânea pornit și după închiderea aplicației pe macOS; în plus, închiderea ferestrei principale închide acum complet aplicația (inclusiv proiecția de pe al doilea ecran)

---

## v1.3.6 (07 Iunie 2026)

### Modificări
- Realtime: prezentări PowerPoint deschise cu formatarea lor și editabile în timp real chiar în timpul proiecției, editor pe tot ecranul (liste, coloane, casete mutabile), șabloane incluse și personale, păstrate la actualizări; Ceas cu fundal la alegere, schimbabil live; recuperarea parolei direct din aplicație — cod de deblocare dictat telefonic de autori, plus schimbarea parolei din Setări → Administrare; la instalare se cer biserica și localitatea (instalările existente le completează la prima pornire după actualizare), pentru evidența instalărilor și sprijin la recuperarea parolei; acțiunile sensibile (editare imnuri, importuri, ștergere șabloane) cer parola; pornirea aplicației maximizată; consum redus — video-ul de fundal se oprește când nu se vede

---

## v1.3.5 (06 Iunie 2026)

### Modificări
- eliminat textul fantomă «Se încarcă...» care se întrezărea pe ecranul de proiecție în spatele ceasului și la tranziții

---

## v1.3.4 (06 Iunie 2026)

### Modificări
- contribuții: corecturile și imnurile adăugate de utilizatori ajung automat la autori pentru verificare (după 7 zile de stabilitate — pleacă doar forma finală), iar autorii pot publica corecturi care ajung la toată lumea la pornirea aplicației, fără instalare de versiune nouă

---

## v1.3.3 (06 Iunie 2026)

### Modificări
- panoul Ceas refăcut: ceas analogic sau digital la alegere, opțiune pentru afișarea secundelor, sugestii de text potrivite pentru fiecare mod; taburile redenumite: «Ceas» și «Realtime text»

---

## v1.3.2 (05 Iunie 2026)

### Modificări
- iconița AdventShow de pe desktop revine garantat după fiecare actualizare (installerul o recrea doar la instalări noi); actualizările apar pe GitHub doar complet încărcate, ca să nu mai existe erori de descărcare în timpul publicării

---

## v1.3.1 (05 Iunie 2026)

### Modificări
- reparat installerul și updaterul pe Windows: iconița de desktop se recrează la fiecare actualizare, instalarea nu mai poate rămâne la jumătate, iar actualizările descarcă installerul complet; mesajul de actualizare e aranjat la fel pe Windows și macOS; pe macOS fereastra de instalare DMG arată acum clar «trage aplicația în Applications»

---

## v1.3.0 (05 Iunie 2026)

### Modificări
- peste 250 de cântări noi pentru copii și tineret — colecțiile Licurici, Companioni, Tineret și Amicus, plus corecturi și completări la Exploratori; numele colecției apare în rezultatele căutării la «Toate»; bazele de date ale instalărilor existente (oricât de vechi) se aduc automat la zi, cu colecțiile noi și corecturile incluse

---

## v1.2.7 (30 Mai 2026)

### Modificări
- actualizare Windows 100% silentioasa: instalare per-user fara UAC, fara click-uri, fara pasi manuali; app si installer semnate

---

## v1.2.6 (30 Mai 2026)

### Modificări
- actualizare nativa cu electron-updater: pe Windows installerul inchide si reporneste aplicatia automat, fara fereastra de comanda si fara pasi manuali; aplicatia si installerul sunt semnate

---

## v1.2.5 (30 Mai 2026)

### Modificări
- fix critic: cautarea in imnuri (numar, titlu, text) si in Biblie era complet nefunctionala in 1.2.4 din cauza unei functii SQL neinregistrate; reparata

---

## v1.2.4 (30 Mai 2026)

### Modificări
- căutare imnuri insensibilă la diacritice (titlu și conținut) — nu mai e nevoie să scrii cu diacritice

---

## v1.2.3 (30 Mai 2026)

### Modificări
- player video universal (sunet + imagine pe orice format comun), pagina video reorganizată, descărcări YouTube stabile, fix actualizare Windows (repornire automată, fără fereastră de comandă), pornire mai rapidă

---

## v1.2.2 (17 Mai 2026)

### Modificări
- fix descărcare YouTube — calea ffmpeg nu se rezolva corect în app packaged (spawn ffmpeg ENOENT)

---

## v1.2.1 (17 Mai 2026)

### Modificări
- fix descărcare YouTube — sunetul lipsea pentru că merge-ul yt-dlp eșua silent; acum descărcăm video și audio separat și le mux-uim cu ffmpeg re-encoding audio în AAC pentru compatibilitate Chromium

---

## v1.2.0 (1 Mai 2026)

### Modificări
- Aplicația este acum **semnată digital** pe macOS și Windows
- Pe macOS aplicația este verificată de Apple — nu mai apar avertismente la prima pornire
- Pe Windows installerul este semnat — SmartScreen ar trebui să-l recunoască; la prima instalare poate apărea un avertisment temporar (cum era și înainte) până când Windows învață că aplicația e de încredere

---

## v1.1.32 (18 Aprilie 2026)

### Modificări
- Release de test pentru verificarea mecanismului de actualizare automată

---

## v1.1.31 (18 Aprilie 2026)

### Modificări
- Corecție actualizare Windows: installerul nu pornea după confirmarea UAC — acum se folosește un proces intermediar care așteaptă ca aplicația să se închidă complet înainte de a lansa installerul
- Corecție actualizare macOS: se afișează acum un dialog cu instrucțiuni clare înainte de a deschide DMG-ul; aplicația așteaptă 2 secunde ca DMG-ul să se monteze înainte de a ieși
- Progres descărcare actualizare: afișat acum în MB (ex: 45.2 MB / 107.0 MB) nu doar procente
- Adăugat buton „Descarcă manual din browser" ca alternativă de rezervă în panoul de actualizare

---

## v1.1.30 (18 Aprilie 2026)

### Modificări
- Corecție descărcare video YouTube: sunetul lipsea deoarece video și audio nu erau unite. Acum ffmpeg este folosit automat la descărcare pentru fișiere complete cu sunet.

---

## v1.1.29 (18 Aprilie 2026)

### Modificări
- Corecție navigare cu săgeți după deschiderea proiecției cu Enter din listă
- Corecție sunet video pe Windows (lipsea audio la redarea video-urilor)
- Text proiecție: auto-redimensionare font — textul se potrivește mereu pe ecran, fără scroll
- Header și footer proiecție mai compacte, mai mult spațiu pentru text
- Indicatoare de poziție (puncte) mărite și mai vizibile

---

## v1.1.28 (18 Aprilie 2026)

### Modificări
- Sistem de actualizare simplificat — descarcă și rulează installerul complet
- Sincronizare automată a corecțiilor imnuri din actualizări către baza de date locală
- Eliminare fișiere yml nedorite din release-uri

---

## v1.1.27 (18 Aprilie 2026)

### Modificări
- Proiecția se închide automat după oprirea video (nu mai rămâne ecran negru)
- Ascundere arhive sursă din release-uri GitHub

---

## v1.1.26 (18 Aprilie 2026)

### Modificări
- Corecție eroare „Object has been destroyed" pe Windows la închiderea proiecției
- Corecție URL-uri video cache-uite din versiuni anterioare (format incorect pe Windows)
- Îmbunătățire fiabilitate auto-update delta pe Windows (timp de așteptare mărit)

---

## v1.1.25 (18 Aprilie 2026)

### Modificări
- Corecție video pe Windows, eliminare banner duplicat actualizare, buton deschidere log, îmbunătățiri URLs fișiere locale

---

## v1.1.24 (17 Aprilie 2026)

### Modificări
- Corecție auto-update Windows: script ascuns fără command prompt, retry la copiere app.asar

---

## v1.1.23 (17 Aprilie 2026)

### Modificări
- Corecție proiecție Windows, jurnal detaliat îmbunătățit, corecție imn 562

---

## v1.1.22 (17 Aprilie 2026)

### Modificări
- Navigare cu taste identică pe toate platformele: ←→ Space = navigare slide-uri, ↑↓ = mărire/micșorare font
- Verificare automată actualizări la pornire și din 6 în 6 ore, cu notificare discretă și actualizare cu un click

---

## v1.1.21 (17 Aprilie 2026)

### Modificări
- Verificare actualizări manuală în Setări → Despre (buton „Verifică actualizări" cu descărcare și instalare directă)

---

## v1.1.20 (17 Aprilie 2026)

### Modificări
- Culori proiecție: text alb pe strofă/refren, indicator curent verde elegant
- Windows: shortcut pe desktop la instalare
- Nume installer simplificat (AdventShow-Setup.exe)
- Release curat: doar DMG, Setup.exe, AppImage

---

## v1.1.19 (13 Aprilie 2026)

### Modificări
- Îmbunătățire panou About nativ, test delta update

---

## v1.1.18 (13 Aprilie 2026)

### Modificări
- Îmbunătățire panou About nativ, test delta update

---

## v1.1.17 (13 Aprilie 2026)

### Modificări
- Fix critic: descărcare update nu funcționa (Electron intercepta fs pentru .asar)

---

## v1.1.16 (13 Aprilie 2026)

### Modificări
- Test mecanism delta update v1.1.16

---

## v1.1.15 (13 Aprilie 2026)

### Modificări
- Fix crash la download update, fix CI ffmpeg-static timeout, redesign secțiune Despre

---

## v1.1.14 (13 Aprilie 2026)

### Modificări
- Test delta update

---

## v1.1.13 (13 Aprilie 2026)

### Modificări
- Delta update (descarcă doar codul, nu tot Electron), release script unificat, About simplificat

---

## v1.1.12 (13 Aprilie 2026)

### Corecții
- **Fix auto-update macOS** — înlocuit mecanismul Squirrel/ShipIt (care valida semnătura codului și eșua) cu instalare manuală: extragere zip, înlocuire aplicație, repornire. Funcționează și fără certificat Apple Developer
- **Semnare ad-hoc corectă** — aplicația macOS are acum semnătură ad-hoc completă (resurse sealed) pentru consistență cu Gatekeeper

---

## v1.1.11 (13 Aprilie 2026)

### Corecții
- **Fix auto-update la aceeași versiune** — aplicația nu mai încearcă să se actualizeze la versiunea pe care o rulează deja; comparația corectă a versiunii curente cu cea din release
- **Secțiunea Despre nativă macOS** — dialogul About din meniul aplicației afișează acum numele dezvoltatorilor și contribuțiile lor

---

## v1.1.10 (13 Aprilie 2026)

### Corecții
- **Fix auto-update macOS** — eliminată semnarea ad-hoc care bloca actualizarea automată (macOS Squirrel/ShipIt valida semnătura și eșua). Aplicația rămâne nesemnată, ceea ce este corect pentru distribuție gratuită fără certificat Apple Developer.

---

## v1.1.9 (13 Aprilie 2026)

### Corecții
- **Biblie: toate versetele în previzualizare** — revenire la afișarea tuturor versetelor din capitol în panoul de previzualizare, cu navigare cu săgeți (ca la imnuri)
- **Auto-update: fișierele YAML de metadate** — CI-ul încarcă acum `latest.yml` și `latest-linux.yml` în release, necesare pentru ca electron-updater să detecteze versiuni noi

---

## v1.1.8 (13 Aprilie 2026)

### Corecții
- **Fix build Windows pe CI** — eliminată semnarea cu certificat self-signed care bloca build-ul pe GitHub Actions; eliminat macOS din CI (se face local)
- **Biblie: font auto-resize în previzualizare** — fontul versetului biblic se redimensionează automat la lățimea panoului (interval 12–28px), nu mai rămâne mic și greu de citit

### Îmbunătățiri
- **Secțiunea Despre completată** — afișează lista de funcționalități, numele și contribuțiile fiecărui dezvoltator, link-uri către organizație și cod sursă

---

## v1.1.7 (13 Aprilie 2026)

### Corecții
- **Biblie: previzualizare un singur verset** — previzualizarea afișează doar versetul selectat, nu tot capitolul. Navigare cu săgeți între versete
- **Imnuri: font uniform pe toate strofele** — fontul din panoul de previzualizare se calculează pe baza celui mai lung rând din toate secțiunile și se aplică identic peste tot
- **Video: filtre în sidebar** — bara laterală conține acum butoane de filtrare (Toate / YouTube / Local) cu contoare. Playlist-ul rămâne în zona de conținut
- **Locație fișier clickabilă** — click pe calea fișierului din playlist deschide folderul în Finder / Explorer

### Noutăți
- **Certificat SSL auto-import** — aplicația include un certificat self-signed; pe Windows, installerul NSIS îl importă automat în Trusted Root, eliminând avertismentul SmartScreen

---

## v1.1.6 (12 Aprilie 2026)

### Funcționalități noi
- **Configurare inițială completă** — la prima pornire, aplicația cere și setarea folderului de descărcare pentru videouri (nu doar parola)
- **Import / Export mai clar** — secțiunea de Import / Export este acum etichetată explicit ca fiind pentru imnuri, cu descrieri și butoane clare

---

## v1.1.5 (11 Aprilie 2026)

### Funcționalități noi
- **Previzualizare video sincronizată** — videoul rulează simultan (muted) în panoul de previzualizare și pe proiecție, cu sincronizare automată a timpului
- **Layout redimensionabil** — marginile dintre sidebar, conținut și previzualizare se trag cu mouse-ul; pozițiile se salvează automat între sesiuni
- **Biblie: capitole + versete simultan** — la selectarea unui capitol, capitolele rămân vizibile în partea de sus, versetele apar dedesubt
- **Previzualizare text complet per imn** — în lista de imnuri, textul preview afișează toate strofele pe un singur rând (nu doar prima strofă)

### Îmbunătățiri
- **Căutare Biblie la Enter** — căutarea în textul Bibliei se face doar la apăsarea tastei Enter (nu în timp real), pentru performanță mai bună
- **Fără limită de rezultate** — căutarea în Biblie returnează toate rezultatele (anterior: maxim 200)
- **Panou previzualizare mai lat** — lățimea implicită a panoului de previzualizare a fost dublată (640px)
- **Build macOS pe GitHub Actions** — DMG-ul se compilează acum pe CI, nu doar local

---

## v1.1.4 (12 Aprilie 2026)

### Funcționalități noi
- **Redare video pe proiecție** — suport pentru fișiere MP4, WebM, MOV, MKV, AVI cu conversie automată în MP4 pentru formatele nesuportate nativ
- **Suport YouTube** — lipește un link YouTube direct în aplicație și se redă pe ecranul de proiecție (necesită yt-dlp, se instalează din Setări)
- **Verificare actualizări** — la pornire, aplicația verifică dacă există o versiune mai nouă pe GitHub și afișează un banner cu buton de descărcare
- **Selectare ieșire audio** — alege dispozitivul audio pentru redarea video din Setări

### Îmbunătățiri
- **Căutare Biblie îmbunătățită** — caută corect și fără diacritice (ex: „har" găsește „har" și „hăr")
- **Indicator strofă activă** — strofa care se proiectează este evidențiată vizual cu bară albastră și badge „● LIVE"
- **Pornire proiecție din strofă** — butonul „Proiectează" pornește de la strofa selectată, nu de la prima
- **Căutare în capitol** — căutarea de text funcționează și în cadrul unui capitol selectat

### Corecții
- Imnul 001 afișa o singură strofă — restaurate cele 4 strofe originale

---

## v1.1.3 (11 Aprilie 2026)

### Curățenie
- README simplificat — conține doar informații pentru utilizatorul final
- Linkuri de descărcare corecte, fără versiune hardcodată în fișier
- Fișiere parazite eliminate din release-uri (elevate.exe, AdventShow.exe neambalat)
- Changelog curățat de detalii tehnice interne

---

## v1.1.2 (11 Aprilie 2026)

### Fix proiecție
- **Fix font overflow** — constantele de calcul font au fost ajustate conservativ: zona utilizabilă redusă la ~58vh (din 72vh) pentru a compensa header-ul, footer-ul și padding-ul. Lățimea caracterelor bold compensată cu factor 120 (din 150). Fontul minim coborât la 1.5rem, maxim la 7rem. Imnul 009 și alte imnuri cu text lung nu mai ies din ecran.

---

## v1.1.1 (10 Aprilie 2026)

### Proiecție
- **Font uniform per imn** — dimensiunea fontului se calculează pe baza celei mai dificile strofe/refren din imn și se aplică identic pe toate slide-urile. Fontul nu mai variază de la o strofă la alta, dar rămâne cât mai mare posibil fără a depăși ecranul, indiferent de rezoluția monitorului.
- Versetele biblice rămân cu dimensionare individuală (sunt independente).

---

## v1.1.0 (10 Aprilie 2026)

### Redenumire proiect
- Aplicația se numește acum **AdventShow** (anterior „Proiecție Imnuri")
- AppId, productName, shortcut și titlu actualizate peste tot
- Repo mutat la [github.com/AdventTools/AdventShow](https://github.com/AdventTools/AdventShow)

### Corecții interfață
- „Strofa 1/2/3..." în loc de „Strofă 1/2/3..." — corecție de gramatică românească în proiecție, controller și editor
- Indicatorii de poziție (dots) din partea de jos a proiecției sunt acum **albi** și vizibili (anterior erau gri, aproape invizibili)

### Funcționalitate nouă
- **Previne hibernarea / screensaver-ul** — laptopul/PC-ul nu mai intră în sleep cât timp AdventShow e pornit (folosește `powerSaveBlocker` din Electron)
- **Pagina Despre** — tab nou în Setări cu informații despre aplicație, versiune, dezvoltatori și link-uri GitHub

### Documentație
- README complet rescris în română cu instrucțiuni de descărcare și instalare

---

## v1.0.0 (4 Aprilie 2026)

Fork complet rescris al aplicației originale, cu interfață nouă, integrare Biblie, căutare inteligentă și flux de lucru optimizat pentru proiecție în biserică.

---

### Schimbări vizibile (UI / funcționalitate)

#### Interfață complet nouă
- Layout cu 3 coloane: sidebar navigare · lista imnuri/Biblie · panou previzualizare
- Tema „night" (întunecată), optimizată pentru utilizare în semiîntuneric
- Iconuri Lucide React, design compact și modern
- Panoul de previzualizare arată secțiunile imnului cu etichete „Strofa N" / „Refren" colorate distinct
- Textul în previzualizare este aliniat la stânga, etichetele vizibile (albastru deschis pentru strofe, amber pentru refren)

#### Integrare Biblie Cornilescu
- 66 cărți, 31.102 versete — Biblia Cornilescu completă
- Biblia se auto-încarcă la prima pornire (inclusă în installer)
- Navigare pe cărți → capitole → versete, cu previzualizare și proiecție
- Proiecția Bible: text mare, referința versetului dedesubt, fără elemente inutile

#### Căutare inteligentă
- Căutare imnuri după număr, titlu sau conținut
- Căutare Biblie: tastezi „gen 1 1" sau „ps 23" sau „1cor 13 4-7" → se încarcă direct
- Suport pentru cărți cu prefix numeric: „1 imp", „2 cor", „1 tes" etc.
- Căutare parțială funcțională: „deu" → Deuteronom, „ioa" → Ioan

#### Flux tastatură Enter → previzualizare → proiecție
- **Enter (1)** — încarcă primul rezultat din căutare în previzualizare
- **Enter (2)** — proiectează imnul/versetul
- **Escape (1)** — oprește proiecția (păstrează previzualizarea)
- **Escape (2)** — curăță previzualizarea + focus pe câmpul de căutare
- **Săgeți ↑↓** — navighează prin lista de imnuri / secțiuni proiectate
- **/** — focus rapid pe câmpul de căutare

#### Navigare imn curent în proiecție
- Clic pe secțiune în previzualizare → sare la acea secțiune
- Dublu-clic → proiectează direct de la acea secțiune
- Butoane ← → pentru navigare între strofe/refrene

#### Schimbare fluidă între imnuri
- Poți căuta alt imn în timp ce proiectezi — Enter încarcă noul imn fără întrerupere
- Trecerea de la un imn la altul se face fără a opri/reporni proiecția

#### Gestionare categorii și imnuri
- Meniu contextual (clic dreapta): editează, schimbă categoria, șterge
- Editor de imnuri cu strofe/refrene individuale, reordonare, adăugare/ștergere secțiuni
- Sistem parolă admin pentru operații destructive (cu perioadă de grație 5 min)
- Import/export JSON backup

#### Snippet inline în lista de imnuri
- Primul vers al imnului apare pe aceeași linie cu titlul (nu pe rând separat)
- Trunchiat cu „…" dacă nu încape — economisește spațiu vertical

#### Fereastră cu memorie
- Poziția și dimensiunea ferestrei principale se salvează la ieșire
- La repornire, fereastra apare exact unde a fost lăsată

#### Imnuri completate
- 18 imnuri care lipseau au fost importate din fișierele PPT originale
- Total: 922 imnuri în „Imnuri Creștine" (anterior 904)
- Imnuri adăugate: 122, 250–259, 311, 314, 379, 404, 664 A, 664 B, 869

#### Setări proiecție
- Alegere ecran de proiecție (display secundar)
- Fundal: culoare solidă, imagine sau video, cu opacitate reglabilă
- Culoare număr imn și culoare text configurabile
- Dimensiune font proiecție reglabilă (60%–200%, implicit 120%)

