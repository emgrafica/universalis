# Builds server/seed/galleries.json: the seven demo galleries, their music and curated works.
# Every image is a Wikimedia Commons file checked for licence (public domain or CC0), or an
# original work made for Universalis in the style (site/public/originals).
import json, urllib.parse

def commons(url, title, creator, date, licence='Public domain', source=''):
    url = url.split('?')[0]
    parts = url.split('/')
    name = parts[-2] if '/thumb/' in url else parts[-1]
    page = 'https://commons.wikimedia.org/wiki/File:' + urllib.parse.unquote(name)
    credit = f'{source} · via Wikimedia Commons' if source else 'Wikimedia Commons'
    return dict(image=url, page=page, title=title, creator=creator, date=date, licence=licence, credit=credit)

def original(file, title, date='2026'):
    return dict(image=f'/assets/originals/{file}', page='', title=title, creator='Universalis studio', date=date,
                licence='Original work, CC BY 4.0', credit='Made for Universalis in the style of the period')

T = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/'
U = 'https://upload.wikimedia.org/wikipedia/commons/'

galleries = [
 dict(slug='printers-chapel', name="The Printer's Chapel", theme='renaissance',
  tagline='Woodcuts, engravings and the first printed books, 1490–1520',
  music=dict(apple='https://music.apple.com/us/playlist/renaissance-essentials/pl.31cc257dc688474c9654d802c14b8121',
             soundcloud='https://soundcloud.com/2wioomiudg6g/sets/renaissance-music',
             bandcamp='https://bandcamp.com/EmbeddedPlayer/album=1823377281/size=large/bgcol=ffffff/linkcol=9b1c1c/tracklist=false/artwork=small/transparent=true/'),
  listen='apple',
  collections=[
   dict(title="Dürer's Woodcuts and Engravings", intro='Albrecht Dürer turned the woodblock and the copper plate into instruments as fine as the brush.', works=[
     commons(U+'2/2b/D%C3%BCrer_woodcut_series_-_Apocalypse_9.jpg', 'The Apocalypse, plate 9', 'Albrecht Dürer', '1498'),
     commons(T+'a/ab/Albrecht_D%C3%BCrer%2C_Adam_and_Eve%2C_1504%2C_Engraving.jpg/1280px-Albrecht_D%C3%BCrer%2C_Adam_and_Eve%2C_1504%2C_Engraving.jpg', 'Adam and Eve', 'Albrecht Dürer', '1504'),
     commons(U+'0/06/Christ%27s_Descent_into_Limbo_by_D%C3%BCrer.png', "Christ's Descent into Limbo", 'Albrecht Dürer', 'about 1510'),
     commons(T+'3/36/Albrecht_D%C3%BCrer%2C_Saint_Roch%2C_c._1500%2C_NGA_51102.jpg/1280px-Albrecht_D%C3%BCrer%2C_Saint_Roch%2C_c._1500%2C_NGA_51102.jpg', 'Saint Roch', 'Albrecht Dürer', 'about 1500', source='National Gallery of Art, Washington'),
     commons(T+'7/78/Albrecht_D%C3%BCrer%2C_Bath_House%2C_c._1496-1497%2C_NGA_49056.jpg/1280px-Albrecht_D%C3%BCrer%2C_Bath_House%2C_c._1496-1497%2C_NGA_49056.jpg', 'The Bath House', 'Albrecht Dürer', '1496–97', 'CC0', 'National Gallery of Art, Washington'),
     commons(T+'f/f2/Christus_als_Man_van_Smarten%2C_bespot_door_een_soldaat_Passio_domini_nostri_Jesu_%28..%29_%28titel_op_object%29_De_grote_Passie_%28serietitel%29%2C_RP-P-OB-1293.jpg/1280px-Christus_als_Man_van_Smarten%2C_bespot_door_een_soldaat_Passio_domini_nostri_Jesu_%28..%29_%28titel_op_object%29_De_grote_Passie_%28serietitel%29%2C_RP-P-OB-1293.jpg', 'The Great Passion: title page', 'Albrecht Dürer', '1511', 'CC0', 'Rijksmuseum'),
     commons(U+'1/18/The_Scourging_of_Christ_by_Albrecht_D%C3%BCrer.jpg', 'The Scourging of Christ', 'Albrecht Dürer', '1511'),
   ]),
   dict(title='The Nuremberg Chronicle, 1493', intro='One of the first printed books to marry type and picture on the same page: over 1,800 woodcuts.', works=[
     commons(T+'1/1c/Nuremberg_chronicles_-_Nuremberga.png/1280px-Nuremberg_chronicles_-_Nuremberga.png', 'View of Nuremberg', 'Michael Wolgemut and Wilhelm Pleydenwurff', '1493'),
     commons(U+'e/e7/Nuremberg_Chronicle_woodcut_Emperor_Augustus.jpg', 'Emperor Augustus', 'Michael Wolgemut and Wilhelm Pleydenwurff', '1493'),
     commons(T+'0/05/Nuremberg_Chronicle_-_Tiburtine_Sibyl_%28XCIIIv%29_edit.jpg/1280px-Nuremberg_Chronicle_-_Tiburtine_Sibyl_%28XCIIIv%29_edit.jpg', 'The Tiburtine Sibyl', 'Michael Wolgemut and Wilhelm Pleydenwurff', '1493'),
     commons(T+'1/1a/Solon_-_Woodcut_from_the_Nuremberg_Chronicle.jpg/1280px-Solon_-_Woodcut_from_the_Nuremberg_Chronicle.jpg', 'Solon', 'Michael Wolgemut and Wilhelm Pleydenwurff', '1493', 'CC0'),
     commons(U+'5/58/Hegesippus_Egesippus_Nuremberg_Chronicle_cropped.png', 'Hegesippus', 'Workshop of Michael Wolgemut', '1493'),
     commons(T+'3/36/Nuremberg_chronicles_-_BVJA.png/1280px-Nuremberg_chronicles_-_BVJA.png', 'A city view', 'Michael Wolgemut and Wilhelm Pleydenwurff', '1493'),
   ]),
  ]),
 dict(slug='gaslight-rooms', name='The Gaslight Rooms', theme='victorian',
  tagline='Chromolithographs, ornament and wallpaper from the age of steam',
  music=dict(apple='https://music.apple.com/us/playlist/edward-elgar-essentials/pl.f1ee6be8b30d47a481e05a5347a879f1',
             soundcloud='https://soundcloud.com/user-452656178/sets/victorian-music',
             bandcamp='https://bandcamp.com/EmbeddedPlayer/album=1543689708/size=large/bgcol=ffffff/linkcol=7a1f1f/tracklist=false/artwork=small/transparent=true/'),
  listen='soundcloud',
  collections=[
   dict(title='Chromolithograph Trade Cards', intro='Colour printing made advertising a pocket-sized art form. Shops gave these cards away by the million.', works=[
     commons(T+'2/23/Trade_Card%2C_Manhattan_Watch_Co.%2C_after_1884_%28CH_18382177%29.jpg/1280px-Trade_Card%2C_Manhattan_Watch_Co.%2C_after_1884_%28CH_18382177%29.jpg', 'Trade card, Manhattan Watch Co.', 'Unknown artist', 'after 1884', source='Cooper Hewitt'),
     commons(T+'a/a9/Victorian_Christmas_Trade_Card.jpg/1280px-Victorian_Christmas_Trade_Card.jpg', 'Christmas trade card', 'Unknown artist', 'about 1900'),
     commons(T+'2/2f/Die-cut_Victorian_hand_fan_advertising_card.jpg/1280px-Die-cut_Victorian_hand_fan_advertising_card.jpg', 'Die-cut hand fan advertising card', 'Unknown artist', '1880s'),
     commons(T+'6/6d/Hummingbird_Christmas_trade_card_-_circa_1890s.jpg/1280px-Hummingbird_Christmas_trade_card_-_circa_1890s.jpg', 'Hummingbird Christmas card', 'Unknown artist', '1890s'),
     commons(U+'c/c5/Estey_Salon_Organ_%28late_19th_century%29_clipped_from_trade_card.jpg', 'Estey Salon Organ', 'Unknown artist', 'late 19th century'),
   ]),
   dict(title='The Grammar of Ornament, 1868', intro="Owen Jones gathered the world's patterns into one book, printed in up to 20 colours per plate.", works=[
     commons(T+'0/05/Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_001_-_300ppi.jpg/1280px-Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_001_-_300ppi.jpg', 'Plate 1', 'Owen Jones', '1868'),
     commons(T+'6/61/Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_035_-_300ppi.jpg/1280px-Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_035_-_300ppi.jpg', 'Plate 35', 'Owen Jones', '1868'),
     commons(T+'1/15/Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_043_-_300ppi.jpg/1280px-Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_043_-_300ppi.jpg', 'Plate 43', 'Owen Jones', '1868'),
     commons(T+'1/1c/Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_059_-_300ppi.jpg/1280px-Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_059_-_300ppi.jpg', 'Plate 59', 'Owen Jones', '1868'),
     commons(T+'1/14/Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_060_-_300ppi.jpg/1280px-Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_060_-_300ppi.jpg', 'Plate 60', 'Owen Jones', '1868'),
     commons(T+'2/21/Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_062_-_300ppi.jpg/1280px-Owen_Jones_-_Grammar_of_Ornament_-_1868_-_plate_062_-_300ppi.jpg', 'Plate 62', 'Owen Jones', '1868'),
   ]),
   dict(title='William Morris Wallpapers', intro='Hand-printed from pearwood blocks: the pattern books that set the look of the Victorian home.', works=[
     commons(U+'2/2f/Morris_Jasmine_Wallpaper_1872.png', 'Jasmine', 'William Morris', '1872'),
     commons(U+'9/9b/Morris_Daisy_wallpaper_1864.jpg', 'Daisy', 'William Morris', '1864'),
     commons(U+'b/b4/William_Morris_design_for_Trellis_wallpaper_1862.jpg', 'Design for Trellis', 'William Morris', '1862'),
     commons(U+'0/00/Morris_Fruit_wallpaper_c_1866.jpg', 'Fruit', 'William Morris', 'about 1866'),
     commons(U+'7/76/Morris_Powdered_wallpaper_1874.jpg', 'Powdered', 'William Morris', '1874'),
     commons(U+'9/90/Morris_Grafton_wallpaper_c_1883.jpg', 'Grafton', 'William Morris', 'about 1883'),
   ]),
  ]),
 dict(slug='maison-mucha', name='Maison Mucha', theme='nouveau',
  tagline='Posters, whiplash curves and the art forms of nature, 1894–1904',
  music=dict(apple='https://music.apple.com/us/playlist/erik-satie-essentials/pl.46ea308105314f3d8564d702f95d358f',
             soundcloud='https://soundcloud.com/megs-marie-400649094/sets/debussy-ravel-satie',
             bandcamp='https://bandcamp.com/EmbeddedPlayer/album=1653747549/size=large/bgcol=ffffff/linkcol=5b6b3a/tracklist=false/artwork=small/transparent=true/'),
  listen='bandcamp',
  collections=[
   dict(title='Posters by Alphonse Mucha', intro='Sarah Bernhardt, the theatre and the printer F. Champenois: the posters that made Paris stop in the street.', works=[
     commons(T+'5/57/Alphonse_Mucha_-_Poster_for_Victorien_Sardou%27s_Gismonda_starring_Sarah_Bernhardt.jpg/1280px-Alphonse_Mucha_-_Poster_for_Victorien_Sardou%27s_Gismonda_starring_Sarah_Bernhardt.jpg', 'Gismonda', 'Alphonse Mucha', '1894'),
     commons(T+'7/70/Alfons_Mucha_-_1896_-_La_Dame_aux_Cam%C3%A9lias_-_Sarah_Bernhardt.jpg/1280px-Alfons_Mucha_-_1896_-_La_Dame_aux_Cam%C3%A9lias_-_Sarah_Bernhardt.jpg', 'The Lady of the Camellias', 'Alphonse Mucha', '1896'),
     commons(T+'4/4c/Alfons_Mucha_-_Poster_for_%27Salon_des_Cent_Mucha_Exhibition_June_1897%27.jpg/1280px-Alfons_Mucha_-_Poster_for_%27Salon_des_Cent_Mucha_Exhibition_June_1897%27.jpg', 'Salon des Cent, June 1897', 'Alphonse Mucha', '1897'),
     commons(T+'9/90/Alphonse_Mucha_-_Zodiac%2C_1869.jpg/1280px-Alphonse_Mucha_-_Zodiac%2C_1869.jpg', 'Zodiac', 'Alphonse Mucha', '1896'),
     commons(T+'d/d0/Reverie_1897.jpg/1280px-Reverie_1897.jpg', 'Reverie', 'Alphonse Mucha', '1897'),
   ]),
   dict(title='Art Forms in Nature, 1904', intro="Ernst Haeckel's plates of jellyfish, mosses and hummingbirds gave Art Nouveau architects a new vocabulary.", works=[
     commons(T+'8/8e/Haeckel_Trochilidae.jpg/1280px-Haeckel_Trochilidae.jpg', 'Hummingbirds', 'Ernst Haeckel', '1904'),
     commons(T+'e/ee/Haeckel_Muscinae.jpg/1280px-Haeckel_Muscinae.jpg', 'Mosses', 'Ernst Haeckel', '1904'),
     commons(T+'3/39/Haeckel_Lichenes.jpg/1280px-Haeckel_Lichenes.jpg', 'Lichens', 'Ernst Haeckel', '1904'),
     commons(T+'4/44/Haeckel_Prosobranchia.jpg/1280px-Haeckel_Prosobranchia.jpg', 'Sea snails', 'Ernst Haeckel', '1904'),
   ]),
  ]),
 dict(slug='werkstatt', name='Werkstatt', theme='bauhaus',
  tagline='Form follows function: prints and studies from the Bauhaus years',
  music=dict(apple='https://music.apple.com/us/playlist/kurt-weill-essentials/pl.9abb2e5e204b40c0949f51df674b7e15',
             soundcloud='https://soundcloud.com/steve-schmersal/sets/kurt-weill',
             bandcamp='https://bandcamp.com/EmbeddedPlayer/album=1200461706/size=large/bgcol=ffffff/linkcol=d42a20/tracklist=false/artwork=small/transparent=true/'),
  listen='apple',
  collections=[
   dict(title='Kandinsky: Small Worlds, 1922', intro='Twelve prints Wassily Kandinsky made in his first year teaching at the Bauhaus in Weimar.', works=[
     commons(T+'b/b0/Kleine_Welten_I_%28Small_Worlds_I%29_MET_DP855290.jpg/1280px-Kleine_Welten_I_%28Small_Worlds_I%29_MET_DP855290.jpg', 'Small Worlds I', 'Wassily Kandinsky', '1922', 'CC0', 'The Metropolitan Museum of Art'),
     commons(T+'5/5c/Kleine_Welten_II_%28Small_Worlds_II%29_MET_DP855291.jpg/1280px-Kleine_Welten_II_%28Small_Worlds_II%29_MET_DP855291.jpg', 'Small Worlds II', 'Wassily Kandinsky', '1922', 'CC0', 'The Metropolitan Museum of Art'),
     commons(T+'b/b5/Wassily_Kandinsky_Kleine_Welten_V.jpg/1280px-Wassily_Kandinsky_Kleine_Welten_V.jpg', 'Small Worlds V', 'Wassily Kandinsky', '1922'),
     commons(T+'d/d4/Wassily_Kandinsky_Kleine_Welten_VII.jpg/1280px-Wassily_Kandinsky_Kleine_Welten_VII.jpg', 'Small Worlds VII', 'Wassily Kandinsky', '1922'),
     commons(T+'0/00/Wassily_Kandinsky_Kleine_Welten_IX.jpg/1280px-Wassily_Kandinsky_Kleine_Welten_IX.jpg', 'Small Worlds IX', 'Wassily Kandinsky', '1922'),
     commons(T+'c/cb/1922_Kandinsky_Kleine_Welten_X.JPG/1280px-1922_Kandinsky_Kleine_Welten_X.JPG', 'Small Worlds X', 'Wassily Kandinsky', '1922'),
   ]),
   dict(title='Klee, Moholy-Nagy and De Stijl', intro='Masters of the Bauhaus workshops, and the Dutch movement that pushed them towards pure geometry.', works=[
     commons(U+'4/43/Garten-Plan%2C_Paul_Klee_%281922%29.jpg', 'Garden Plan', 'Paul Klee', '1922'),
     commons(U+'4/48/Schwankendes_Gleichgewicht%2C_Paul_Klee_%281922%29.jpg', 'Unstable Equilibrium', 'Paul Klee', '1922'),
     commons(T+'e/eb/Paul_Klee_-_Gespenst_eines_Genies_%28Ghost_of_a_Genius%29_-_Google_Art_Project.jpg/1280px-Paul_Klee_-_Gespenst_eines_Genies_%28Ghost_of_a_Genius%29_-_Google_Art_Project.jpg', 'Ghost of a Genius', 'Paul Klee', '1922'),
     commons(U+'d/dc/L%C3%A1szl%C3%B3_Moholy-Nagy%2C_LIS_1922.jpg', 'LIS', 'László Moholy-Nagy', '1922'),
     commons(U+'d/d4/Collage_mit_2_Kreuzen_%28Collage_with_2_Crosses%29_by_L%C3%A1szl%C3%B3_Moholy-Nagy%2C_1922.jpg', 'Collage with Two Crosses', 'László Moholy-Nagy', '1922'),
     commons(U+'d/d2/Theo_van_Doesburg_Design_for_a_poster.jpg', "Design for a Section d'Or poster", 'Theo van Doesburg', '1920'),
   ]),
  ]),
 dict(slug='raster', name='Raster', theme='swiss',
  tagline='Grid, type, clarity. A gallery of objective design',
  music=dict(apple='https://music.apple.com/us/playlist/minimalism/pl.bb5b85902ebe413cbea8d168213739d8',
             soundcloud='https://soundcloud.com/gregor-sobinkovic/sets/reich-best-of-steve-reich',
             bandcamp='https://bandcamp.com/EmbeddedPlayer/album=3376465769/size=large/bgcol=ffffff/linkcol=e30613/tracklist=false/artwork=small/transparent=true/'),
  listen='bandcamp',
  collections=[
   dict(title='Grid Studies', intro='Original posters made for this gallery on a strict modular grid. The Swiss masters’ own posters remain in copyright, so these follow their principles, not their works.', works=[
     original(f'swiss-{i}.svg', t) for i, t in enumerate(['Konzert', 'Raster 1', 'Form und Farbe', 'Linie', 'Ausstellung', 'Zeit'], 1)
   ]),
   dict(title='The Public Poster, 1936–1940', intro="Silkscreen posters from the US Federal Art Project: public works, in the public domain, already reaching for the modernist grid.", works=[
     commons(T+'b/be/WPA_Art_Poster_Albany.tif/lossy-page1-960px-WPA_Art_Poster_Albany.tif.jpg', 'WPA art poster, Albany', 'Works Progress Administration', '1938'),
     commons(U+'b/b2/WPA_Federal_Art_Project_general_exhibition_LCCN98513158.jpg', 'Federal Art Project general exhibition', 'Work Projects Administration Poster Collection', '1936', source='Library of Congress'),
     commons(U+'4/49/WPA_Federal_Art_Project_exhibition_-_mural_studies_LCCN98513156.jpg', 'Exhibition of mural studies', 'Work Projects Administration Poster Collection', '1936', source='Library of Congress'),
     commons(T+'d/dd/Exhibition_-_WPA_Federal_Art_Project_LCCN98513179.jpg/1280px-Exhibition_-_WPA_Federal_Art_Project_LCCN98513179.jpg', 'Exhibition, Federal Art Project', 'Work Projects Administration Poster Collection', '1936–41', source='Library of Congress'),
     commons(T+'2/26/100_Water_Colors_WPA_Art_Project_poster_1940.jpg/1280px-100_Water_Colors_WPA_Art_Project_poster_1940.jpg', '100 Water Colors', 'Federal Art Project', '1940'),
   ]),
  ]),
 dict(slug='kaleidoscope', name='The Kaleidoscope Ballroom', theme='psychedelic',
  tagline='Melting letters, vibrating colour, and the strange forms of the sea',
  music=dict(apple='https://music.apple.com/us/playlist/best-of-60s-psychedelic-rock/pl.c4964b9e5ea542f0950d1d73d94bcab3',
             soundcloud='https://soundcloud.com/david-dao-658947858/sets/60s-garage-punk-psychedelic-1',
             bandcamp='https://bandcamp.com/EmbeddedPlayer/album=87057479/size=large/bgcol=ffffff/linkcol=e0218a/tracklist=false/artwork=small/transparent=true/'),
  listen='soundcloud',
  collections=[
   dict(title='Light Show', intro='Original posters made for this gallery with melting lettering and clashing colour. The 1960s originals remain in copyright; the style is free to use.', works=[
     original(f'psych-{i}.svg', t) for i, t in enumerate(['Tune In', 'Electric Garden', 'Wavelength', 'Sun Dance', 'Kaleidoscope', 'Far Out'], 1)
   ]),
   dict(title='Kunstformen der Natur', intro="Haeckel's 1904 plates were pinned to dormitory walls in the 1960s: symmetry so intense it seems to move.", works=[
     commons(T+'a/a9/Haeckel_Actiniae.jpg/1280px-Haeckel_Actiniae.jpg', 'Sea anemones', 'Ernst Haeckel', '1904'),
     commons(T+'6/6e/Haeckel_Stephoidea.jpg/1280px-Haeckel_Stephoidea.jpg', 'Radiolarians', 'Ernst Haeckel', '1904'),
     commons(T+'d/de/Haeckel_Discomedusae_8.jpg/1280px-Haeckel_Discomedusae_8.jpg', 'Jellyfish', 'Ernst Haeckel', '1904'),
     commons(T+'6/69/Haeckel_Chaetopoda-edit.jpg/1280px-Haeckel_Chaetopoda-edit.jpg', 'Bristle worms', 'Ernst Haeckel', '1904'),
     commons(T+'f/fd/Haeckel_Chiroptera.jpg/1280px-Haeckel_Chiroptera.jpg', 'Bats', 'Ernst Haeckel', '1904'),
   ]),
  ]),
 dict(slug='squiggle', name='Studio Squiggle', theme='memphis',
  tagline='Confetti, clashing pastels and serious fun, after Milan 1981',
  music=dict(apple='https://music.apple.com/ca/playlist/italo-disco-essentials/pl.68950d94cd5e43b79f3a7cffc1c126cd',
             soundcloud='https://soundcloud.com/mapnxyaha/sets/italo-disco',
             bandcamp='https://bandcamp.com/EmbeddedPlayer/album=1214764995/size=large/bgcol=ffffff/linkcol=ff4f9a/tracklist=false/artwork=small/transparent=true/'),
  listen='bandcamp',
  collections=[
   dict(title='Confetti Objects', intro='Original works made for this gallery: furniture-like stacks, squiggles and terrazzo. The Memphis Group’s designs remain in copyright, so these play by its rules instead.', works=[
     original(f'memphis-{i}.svg', t) for i, t in enumerate(['Totem', 'Squiggle Chair', 'Terrazzo', 'Pyramid Party', 'Lamp for Nobody', 'Bookcase Dream'], 1)
   ]),
   dict(title='Pattern Library', intro='Laminate patterns for an imaginary showroom: dots, zigzags and bacterio.', works=[
     original(f'memphis-{i}.svg', t) for i, t in enumerate(['Bacterio Pink', 'Zigzag Mint', 'Dots on Dots', 'Lightning', 'Grid Candy', 'Wave Laminate'], 7)
   ]),
  ]),
]
json.dump(galleries, open('/home/claude/universalis/server/seed/galleries.json', 'w'), indent=1, ensure_ascii=False)
print(sum(len(c['works']) for g in galleries for c in g['collections']), 'works in', len(galleries), 'galleries')
