import records from '../records.json' with { type: 'json' };
import type { Phase } from './route.ts';

export type Language = 'zh' | 'en';
export type Pair = readonly [string, string];
export const words = (lang: Language, p: Pair) => (lang === 'zh' ? p[0] : p[1]);
export const periods = {
  qing: ['乾隆图景', 'Qianlong'],
  photo: ['19 世纪旧照', '19th c. views'],
  site: ['遗址 · 2021', 'Ruins · 2021'],
} as const;

export const introductions: Record<Phase, Pair> = {
  qing: [
    '据故宫藏铜版画《海晏堂西面》第十图推演。图版约绘刻于 1781 至 1786 年，石色、尺度和水势仍须推敲。',
    'An interpretation of plate 10 in the Palace Museum’s album of copper engravings, made around 1781–86. Scale, colours and the movement of water remain uncertain.',
  ],
  photo: [
    '1860 年英法联军劫掠圆明园，英军随后大规模纵火。本景以奥尔末西面照为主（MIT 题 1873 年），参照穆尔和查尔德的照片。枝条遮住阶脚，水位不明。',
    'British and French troops looted Yuanmingyuan in 1860. British troops then set much of it on fire. Our main view is by Ernst Ohlmer, dated 1873 by MIT. Photographs by Moore and Child add detail. Branches hide the lower steps. The water level is unknown.',
  ],
  site: [
    '以 2021 年 2 月 17 日的照片为主，兼看 2011 至 2019 年的近照和围护。残件曾经整理，位置和数量只作示意。',
    'Based mainly on two views from 17 February 2021, with details of the shell and fence from photographs taken in 2011–19. Some stones have been repositioned. Their placement here is approximate.',
  ],
};

export const grades = {
  A: ['直接依据', 'Direct evidence'],
  B: ['有据推断', 'Informed inference'],
  C: ['艺术演绎', 'Artistic interpretation'],
  D: ['存在争议', 'Disputed'],
} as const;

export const categories = {
  shell: ['石贝壳', 'The carved shell'],
  zodiac: ['十二生肖', 'The zodiac figures'],
  water: ['水法与报时', 'Fountains and timekeeping'],
  pool: ['池形与尺度', 'The shape of the pool'],
  stairs: ['曲阶与引水槽', 'Stairs and water channels'],
  facade: ['西门与主楼', 'The west entrance'],
  garden: ['庭院与光色', 'The garden and its light'],
  context: ['分期与视点', 'Dates and viewpoints'],
} as const;
export type Category = keyof typeof categories;
export function categoryTitle(phase: Phase, topic: Category): Pair {
  if (phase === 'site' && topic === 'facade') return ['壳后遗构', 'Remains behind the shell'];
  if (phase !== 'qing' && topic === 'zodiac') return ['残座与生肖', 'Plinths and zodiac figures'];
  return categories[topic];
}

export const animals: Record<string, Pair> = {
  rat: ['鼠', 'Rat'],
  ox: ['牛', 'Ox'],
  tiger: ['虎', 'Tiger'],
  rabbit: ['兔', 'Rabbit'],
  dragon: ['龙', 'Dragon'],
  snake: ['蛇', 'Snake'],
  horse: ['马', 'Horse'],
  goat: ['羊', 'Goat'],
  monkey: ['猴', 'Monkey'],
  rooster: ['鸡', 'Rooster'],
  dog: ['狗', 'Dog'],
  pig: ['猪', 'Pig'],
};

// Group the contour studies by available object photographs. This tag does
// not apply to the separately interpreted bodies, colours or seats.
export const observedHead = (name: string) =>
  ['ox', 'rabbit', 'pig', 'rat', 'tiger', 'horse', 'monkey'].includes(name);

// A short observation to try with the movable lamp. The full note, grade and
// provenance travel with the selected figure in the evidence panel.
export const headGuide: Record<string, Pair> = {
  rat: [
    'B · 参照国博藏品。看小耳之间的宽额如何收向细长的吻端。',
    'B · Based on the museum piece. Follow the broad forehead down to the narrow muzzle.',
  ],
  ox: [
    'B · 比照实物，双角向前弯。试把灯移到侧面看额上的卷毛。',
    'B · See how the horns turn forwards. Side light reveals the curls on the brow.',
  ],
  tiger: [
    'B · 参考展柜三面照片。眉弓上挑，虎须的原貌未定。',
    'B · Three photographs guide the raised brow. The original whiskers are uncertain.',
  ],
  rabbit: [
    'B · 参照国博藏品。试转到侧面，看长耳内缘与短吻。',
    'B · Based on the museum piece. Turn to see the folded ear and short muzzle.',
  ],
  dragon: [
    'C · 依据版画与清代龙饰补形。合影中龙首的归属仍待核。',
    'C · Inspired by the engraving and Qing dragon motifs. The head in the group photo has a disputed attribution.',
  ],
  snake: [
    'C · 喷口位置由模型设定，鳞片的形状和排列都是补画。',
    'C · The shape and spacing of the scales and the jet opening are conjectural.',
  ],
  horse: [
    'B · 头形参考三向照片。眼周细毛依据翻模观察，疏密为推演。',
    'B · Three views guide the form. Fine hairs near the eye were cast. Spacing is inferred.',
  ],
  goat: [
    'C · 旋转看双角的弧线。角形和须束细部都出于想象。',
    'C · Turn to trace the horns. Their curves and the beard are speculative.',
  ],
  monkey: [
    'B · 参考拍品著录，比对朝前的双目和张口内的齿列。',
    'B · The catalogue describes forward-facing eyes and rows of teeth inside the mouth.',
  ],
  rooster: [
    'C · 看侧光怎样穿过鸡冠边缘。层叠的羽片是装饰性补形。',
    'C · Follow the edge of the comb. The layered feathers are a decorative interpretation.',
  ],
  dog: [
    'C · 耳廓、眉骨和短毛由本作补形，不据此判断犬种。',
    'C · We imagined the ears, brow and fur. The breed is unknown.',
  ],
  pig: [
    'B · 从侧面看下垂的折耳，再转到正面看鼻孔。轮廓参考展照。',
    'B · Based on exhibition views. Turn from the fold of the ear to the nostrils.',
  ],
};

const subjects: Record<string, Category> = {
  shell: 'shell',
  rockery: 'shell',
  zodiac: 'zodiac',
  plinth: 'zodiac',
  water: 'water',
  stairs: 'stairs',
  gutter: 'stairs',
  facade: 'facade',
  ground: 'garden',
  garden: 'garden',
  planting: 'garden',
  'site.fence': 'pool',
  'site.fragments': 'facade',
  pool: 'pool',
};
export function topicOf(subject: string): Category {
  return subjects[subject] ?? subjects[subject.split('.')[0]!] ?? 'context';
}

// The same landmark can support different claims at different dates.
export const study: Record<Phase, Partial<Record<Category, number[]>>> = {
  qing: {
    shell: [4, 92, 125, 56, 94, 139, 140, 141, 33, 29, 45],
    zodiac: [5, 6, 7, 36, 138, 37, 34, 35, 41, 65, 71, 72, 73, 74, 75, 76, 82, 83, 85, 86],
    water: [
      49, 117, 116, 8, 118, 119, 146, 51, 147, 54, 9, 94, 139, 140, 141, 95, 102, 45, 57, 87, 130, 131,
      14, 67, 85, 86,
    ],
    pool: [13, 123, 127, 124, 130, 131, 64, 48, 50, 31, 41, 55, 79, 58],
    stairs: [12, 144, 145, 93, 122, 14, 96, 94, 121, 126, 95, 11, 42],
    facade: [10, 11, 16, 142, 143, 135, 136, 137, 132, 133, 134, 15, 30, 128, 38, 129, 66, 67],
    garden: [39, 77, 78, 81, 84, 38, 32, 88, 89, 68, 70, 67],
    context: [1, 2, 3, 29, 32, 69, 39],
  },
  photo: {
    shell: [18, 97, 23, 29, 33],
    zodiac: [19, 22, 53, 5, 41, 65],
    pool: [44, 101, 31, 48, 50],
    stairs: [21, 98, 108, 99, 107, 113, 114, 115, 22, 46, 96],
    facade: [20, 104, 105, 106, 109, 110, 111, 22, 53, 46, 16],
    garden: [23, 120, 44, 80, 90, 112, 39, 68, 70],
    context: [17, 100, 103, 52, 53, 1, 29, 32, 69, 39],
  },
  site: {
    shell: [43, 24, 33, 29],
    zodiac: [59, 65, 25, 41, 47, 5],
    pool: [27, 63, 26, 62, 48, 50, 31],
    facade: [28, 60, 148, 61, 40, 47],
    garden: [27, 39, 26, 91, 68, 70],
    context: [47, 29, 32, 1, 69, 39],
  },
};

const translations: Record<string, string> = {
  C001: 'This is the west forecourt of Haiyantang in Changchun Yuan. A later building at Zhonghai once bore the same name.',
  C002: 'The excavation report dates the hall’s substantial completion to 1759. A plaque was hung later, in 1781.',
  C003: 'The series that includes plate 10 was made between 1781 and 1786. The Hong Kong Palace Museum’s guide credits the drawings to Yilantai and others and the engraving to the imperial workshops. The exact printing date of this particular set remains uncertain.',
  C004: 'Trace a line straight down from the west door in plate 10. A large shell sits on the same axis.',
  C005: 'The engraver shows six seated figures on each side. The image alone cannot establish whether all twelve spouted at once.',
  C006: 'Face east across the pool. Reading outwards from the shell, the north row on the left runs Ox, Rabbit, Snake, Goat, Rooster, Pig. On the right are Rat, Tiger, Dragon, Horse, Monkey, Dog. Head angles are approximate.',
  C007: 'This model follows the Palace Museum’s description of metal heads on stone bodies. Some accounts call the figures “bronze”, but one uses this label alongside a description of stone bodies. A translated account of the 1780 visit also describes bronze figures without distinguishing heads from bodies.',
  C008: 'An account of the 1780 visit in translation mentions each animal in its turn. The 1803 account gives two hours per animal. Some accounts add a simultaneous noon display. A text describing a display after a full day names Dashuifa. Equipment failures and occasional operation during imperial visits complicate that picture. These are illustrative settings. No daily log has been verified.',
  C009: 'Choose the Horse alone, all twelve jets or still water. Jet paths and timing are illustrative and independent of the clock.',
  C010: 'The main building had eleven bays facing west. These include the central entrance and the flanking wings.',
  C011: 'Curving stairs led up to the main entrance on the upper floor. The other Haiyantang at Zhonghai had a different approach.',
  C012: 'Plate 10 shows a balustraded stairway on either side of the shell. It gives no reliable count of the steps.',
  C013: 'The near edge of the pool curves out towards the viewer in the engraving. There are scrolls on either side.',
  C014: 'Stepped channels appear to run above the figures. Two related stones at Peking University offer clues to the profile. Their exact places are unknown. A reading published in 1803 describes jets by the stairs. The MIT essay mentions 50 small fountains and three basins.',
  C015: 'Peacock green tiles and yellow ridge pieces are plausible. How those colours were distributed across the roof remains uncertain.',
  C016: 'The engraving suggests five sections in the upper storey column shafts. A study using the dimensions of a surviving base found that four matched the early photograph better.',
  C017: 'MIT catalogues views H and I as 1873. Durand dates the series to about 1875. Figure 6 in Thiriez reproduces the same view as I and dates it to about 1875. We follow MIT’s label. The exposure date remains uncertain.',
  C018: 'The lip and folds of the shell are visible through branches in Ohlmer’s west view H. Individual seams are hard to trace.',
  C019: 'The rows of figures cannot be seen in the photograph. Obstructions in the foreground prevent us from dating each loss.',
  C020: 'The ornamental crest and part of the cornice above the door are still visible in the west view.',
  C021: 'Surviving coping suggests the form of the stairs. The lower flights are obscured, so this layer keeps visitors at ground level.',
  C022: 'Part of an upper balustrade survives in view I. The evidence does not extend to every rail in the forecourt.',
  C023: 'Bare branches cross the shell in view H. Their appearance does not give a precise date or month.',
  C024: 'Two main vertical joints run down the shell in a frontal view from 2011. The internal connections are unknown.',
  C025: 'A photograph from 2014 shows carved panels and gaps in the plinth. Some pieces may have been moved.',
  C026: 'The modern rail around the pool appears in an oblique view from 2019. Its position is approximate here.',
  C027: 'The bed of the pool is exposed in the February 2021 photograph. Conditions may vary at other times.',
  C028: 'In 2021, low walls and broken columns stood behind the shell. Trees obscure parts of the background.',
  C029: 'We compare the views at the midpoint of the shell’s lip. The original viewpoints differ, and stones may have moved.',
  C030: 'The working width of the hall is about 47 metres. The small scale of the published plans leaves several metres of uncertainty.',
  C031: 'One reading of Adam’s plan gives 10–11 metres from the lip to the back. Including a shaded area on Durand’s plan gives 18–23 metres. The plans may use different boundaries. A provisional shell width of 3.50 m and the two photographs favour the longer reading.',
  C032: 'The opening view and the final view of the Qianlong tour are raised. Walking brings the camera to an eye height of 1.62 metres. Only the Qianlong interpretation opens the upper walk.',
  C033: 'The proportions of the shell, about twice as wide as it is tall, come from front and side views. The park describes it as about two metres high without specifying how it was measured. The model’s 3.50 m width and 1.76 m height are provisional.',
  C034: 'The catalogued heights of the rat, ox and monkey heads are 30, 43.1 and 45.7 cm respectively. They help check the scale of the heads but cannot establish the height of the seats.',
  C035: 'A 2019 analysis found that the Horse’s head was about 98% copper. The other heads may differ.',
  C036: 'Images of the rat, rabbit, tiger, ox, pig, monkey and horse heads guide their silhouettes. Their presentation today differs from the original setting.',
  C037: 'The dragon, snake, goat, rooster and dog are interpretations of the engraving. Clothing, folds and poses are reconstructed for all twelve figures.',
  C038: 'Only the Qianlong model uses pale pink walls, following a description from the park. The exact hue, weathering, glaze and metal reflections are interpretive.',
  C039: 'Sky, planting, swifts, light and sound are artistic choices. Photographs show branches and foliage. The birds, leaf colours and sounds do not identify historical species or seasons.',
  C040: 'Fragments indicate the extent of the remains. Their arrangement does not represent a stone-by-stone survey.',
  C041: 'In the Qianlong model the seats follow two shallow curves suggested by plans and photographs. Panel joints and carving sizes remain approximate.',
  C042: 'The terrace is set at 5.20 metres for the model, estimated from the entrance, columns and walk. There is no surveyed level here.',
  C043: 'The concave shell is still visible between the plinths in the 2021 photograph.',
  C044: 'The pool area is retained for comparison. Much of its edge is hidden in the photograph, leaving the water level unknown.',
  C045: 'A second, tiered fountain stands on the same axis in front of the shell in plate 10.',
  C046: 'Damaged edges and hidden areas are interpreted from the visible outline. The destruction itself is not depicted.',
  C047: 'The site has been cleared and stones have been reset. A published account mentions work in 1992. The effect on each block is unknown.',
  C048: 'Assuming a drop of 1 to 1½ shell widths, two views taken 57 seconds apart suggest roughly five widths from the back of the shell to a northern bend of the near rim. This cannot establish the original Qing pool line.',
  C049: 'A fine arc leads from the fourth figure on the right towards the pool. Like the MIT commentary, we read it as a jet from the Horse. The plate alone cannot tell us the hour.',
  C050: 'This model uses 17.85 metres from the back of the shell to the westernmost lip. It assumes a 3.50 metre shell and a curved rim. Neither length is a site measurement.',
  C051: 'The excavation report dates the change to a windlass at the eleven-bay building to 1763. For a different date see C146. It also mentions the removal of copper pipes in 1795. These changes do not establish how the jets were timed or when they stopped.',
  C052: 'British and French forces looted Yuanmingyuan in October 1860. British troops then set much of the complex on fire. Later photographs cannot date the loss of individual features.',
  C053: 'MIT labels view I as the north side and identifies the northwest corner, as does Warren. China Photographic Publishing House labels the same view southwest. Thiriez calls it the right wing of the west front and discusses the south wall. A caption in the Chinese edition of Terry Bennett’s book names the northeast corner, possibly in another photograph. The model does not assign damage to either wing on this basis.',
  C054: 'Letters by Bourgeois and Amiot, quoted on pp. 166 and 169 of the 1803 volume, describe manual refilling after the lifting machinery failed. They discuss the European Palaces generally. They do not document individual jets.',
  C055: 'A tall ornament stands on either side of the basin in plate 10. The description on p. 182 of the 1803 volume also mentions the pair. Their function is uncertain.',
  C056: 'A smaller image suggested a face. A clearer impression reveals a pointed leaf with veins and dots. We removed the facial features, carved the dots as beads and placed a single spout at the centre. Some dots could be holes.',
  C057: 'The thick bundle of lines near the centre of the engraving suggests a strong plume, as in the reading on p. 182 of the 1803 volume. Its precise height and pressure are unknown.',
  C064: 'Paired curling shapes on the near rim of the pool suggest two animals facing one another. We gave them small horns and leaf-like crests. The species, depth of carving and any role in the water display are unknown.',
  C065: 'The model uses indented frames and corner leaves on the plinths, drawing on the engraving and the surviving panels. Wear, depth and the details behind the branches in the early photograph are interpretations. The original position of each stone is uncertain.',
  C066: 'The engraving shows lattices, rosettes and curling leaves. The later photographs do not provide a close view of the original doors. The number of panes, leaf veins, borders and joinery are our interpretation.',
  C067: 'Lamplight reveals the door screens. Choosing moonlight keeps the selected water display. It does not establish that the fountains ran at night.',
  C068: 'The wet stone and low sun bring out the direction of the paving. Puddles in the Qianlong scene tell us nothing about the original levels, rainfall or drainage.',
  C070: 'Modern samples of rock, marble and plaster give the stone, walls and glazes different textures and lustres. Their grain and colours tell us nothing about the original materials or where they came from.',
  C069: 'The linework takes inspiration from the engraving of the west front. A single print uses your viewpoint. The triptych uses one position west of the pool. Each head on the zodiac plate is lit and framed separately. The inscription and seal are also modern.',
  C071: 'The 2019 examination of the Horse found rounded grooves in an impression of the fine hairs around its eye. Researchers read them as raised, intermittent lines cast into the surface. This finding applies to the Horse alone.',
  C072: 'The spacing of fine hairs, marks and colours are our choices. Recent reports of scratches and missing whiskers cannot establish the original finish. The studio lamp helps us read the form.',
  C073: 'A frontal photograph constrains the spacing of the nostrils. Two oblique views help us position the eyes, ears and mane of the Horse. Camera angles, the neck joint and the number of locks remain approximate.',
  C074: 'The catalogue describes curls on the Ox’s forehead and rows of teeth in the Monkey’s mouth. The Ox looks up and the Monkey ahead. Their original tilt on the seated figures is unknown.',
  C075: 'Photographs show the Tiger’s raised brow and the two upright openings in the Pig’s snout. Side views reveal tufts on the Tiger’s neck and the fold of the Pig’s ear. Glass and glare obscure finer details.',
  C076: 'We looked at two Qing jade zodiac sets and the gilt copper dragons on the roof of Yuhua Ge. Their carving and the way the brow meets the whiskers and mane inform five speculative heads. They tell us little about the size or colour of the originals.',
  C063: 'We centre the disk on the model axis. One two-view fit puts it about 0.80 m south of this line, but moving the image picks by as little as eight pixels allows offsets on either side. Its relationship to the earlier fountain is unknown.',
  C059: 'Two photographs from 2021 show four adjoining carved panels on the north side and an angled panel beyond a gap. One is clear on the south side. These images alone cannot establish which panels, if any, remain in their Qing positions.',
  C060: 'In the distance behind the shell, two narrower bands of brick-like courses flank a horizontally layered core. These photographs cannot identify when the facing was built.',
  C061: 'Assuming a shell 3.50 metres wide, the vertical slabs including the shell span about 6.4 metres. We place the distant platform 50 metres to the east. Three trial focal lengths suggest a range of 43 to 65 metres.',
  C062: 'Changes to the visitor route were reported in 2016. We estimated the line of railings mainly from a view taken in 2019 and hide it to compare the two photographs from 2021.',
  C058: 'The hidden sides, relief depth, stone colours, symmetry and height are interpretive, as are the rocks and the return of the low rim.',
  C077: 'The main axis may have continued west into the next garden. The plans drawn in 1980 and 1985 show no wall across it. The plan in figure 9 stops short of this area.',
  C078: 'The paired dots on Durand’s plan are shown here as lines of trees. His drawing suggests a path about 2.5 m wide. Spacing, paving, planting and the shade at the far end are our choices.',
  C079: 'Rocks surround the bases of the two tall ornaments in plate 10. A low rim curves out of sight behind them. The image does not establish a circular pool.',
  C080: 'Looking west you will see a stretch of broken path. The photographs face east. The path is our way of carrying the main axis into the trees.',
  C082: 'The park published an old photograph associated with Robert de Semallé. In 2018, Liu Yang argued that a head auctioned in France was from the garden. The sale catalogue described it as a 19th-century work from Indochina. Zhou Ya noted differences in ornament and insufficient evidence. We cannot establish that the photographed object, the auction lot and the fountain head are one and the same.',
  C083: 'The alternative Dragon studies the open jaw and steep crest in the group photograph. The auction lot offers a comparison. We inferred the back, the join, ornament and scale. The court keeps a separate design based on the engraving and Qing ornament.',
  C084: 'Genest identifies two trees flanking the fountain in front of the balconies as pines. We followed their spreading habit. The species, height and exact planting positions are uncertain.',
  C085: 'Reports of the same X-ray examination describe a cavity leading to the mouth of the Horse. An irregular opening at the back could connect it with the neck. The reports give no complete measurements of the lips or channels.',
  C087: 'Dots appear inside pointed petals on the bowl. Scrolls curl back at the shoulder. We chose 32 double-ridged petals, eight pairs of scrolls and nine flowers above, with small blossoms between them in close-up. The counts, profile, reverse and 18 spills are conjectural.',
  C086: 'We chose the openings, jet widths and landing points. We tested each stream against the modelled lips. Only the Horse is described in these technical reports. The internal pipes are not modelled.',
  C088: 'A narrow strip of paving runs straight towards the centre of the pool. Follow the scrollwork down to the bottom of plate 10. The joints run across the strip and diagonally to either side. The print gives no reliable dimensions.',
  C089: 'We set the central slabs 1.98 m across, with staggered diagonal courses of 1.42 by 0.76 m on either side. The joints, angle, thickness and colours are our choices.',
  C090: 'The lower part of photograph H is largely obscured. We follow the diagonal courses in the engraving to help compare viewpoints. We cannot tell how long individual paving stones survived.',
  C092: 'Look up from the great shell. The print shows a shallow dish, a roundel, a hanging fan of petals and two fish facing outwards with their tails raised.',
  C093: 'Behind each row of figures, a long level trough interrupts a run of small stepped basins. The troughs have beaded lips and a pendant ornament. A low animal shape crowns each outer stair.',
  C094: 'Following Guo Daiheng, we let the fish feed the inner watercourses and a pair of stone lions feed the outer ones. A separate opening in the roundel serves the shell. The engraving leaves the plumbing hidden.',
  C095: 'On each stair we modelled ten inner jets and fifteen outer ones. Forty short spills link adjacent cups. Water crosses the landings and turns into the main pool or a shallow outer basin. The connections, heights and flow rates are conjectural.',
  C096: 'The long troughs sit on level stretches of the sloping walls, as suggested by the engraving and photographs. Stones moved to Peking University help with the profile. The position of each stone is unknown. Our dimensions of roughly 2.82 by 0.73 m and the central motif are provisional.',
  C097: 'Below the door, Ohlmer and Moore show a U-shaped edge with a shallow dish below. We keep the rough outline and leave out the fish, the face of the roundel and the crouching animals that we could not make out in these photographs.',
  C098: 'High on the south stair a dark spot marks a pale face beneath a tilted stone. Look near (662,311) in MIT’s 998 × 800 gallery image H, (823,20) in the crop of Moore’s J-00413 and (718,551) in the reproduction of Child’s no. 205. Its depth is unknown.',
  C099: 'We gave the stone a recess about 30 cm deep with a closed back. We fitted it to view H. The fragments and their angles are conjectural. Its purpose and the date of the damage are unknown. We left the other side alone.',
  C100: 'Two reproductions of Child’s no. 205 carry dates a decade apart, 1877 and 1887. The handwriting and image match. A Smithsonian slide shows the same photograph. Both the collection guide and Thiriez date the series to 1877. The earlier date has stronger support. We lack an exposure record for this print.',
  C101: 'In the foreground of Moore’s J-00413, a different stone with a dark opening lies by the pool. The spot on the stair is high on the right. The crop and the wider reproduction show the same exposure.',
  C102: 'In these close views you can pause or follow the flow at quarter speed. Some cameras hover above water or stairs. Focus, time and the switching of jets are aids to looking. They tell us little about historic access or discharge rates.',
  C103: 'Child framed the middle of the façade. Moving south of the axis shifts the shell to the left of the door. Seven points helped us match this view. The height, lens and original framing are unknown. Changing just a few points moves the camera.',
  C104: 'Nested curves frame a fan of carved leaves over the entrance. A pair of scrolls curls in below it. Two bands sweep out to round flowers, leaving a small shield in the centre. The crest is also visible in Ohlmer’s view.',
  C105: 'We modelled the petals and layers of stone from the photographs. The depth of each fold, the thickness of the stone and the space behind it are conjectural. The shield is blank. Its inscription, if any, and the colours are unknown.',
  C106: 'Both photographs show the columns and the doorway. The capitals are incomplete. Child’s closer view reveals jagged edges over the entrance and uneven blocks between the windows.',
  C107: 'Just below and to the right of the spot on the stair, seven bright ridges run across a tilted stone in Child’s view. Branches hide the lower edge. The total count and the purpose of the stone remain unknown.',
  C108: 'The spot on the south stair was aligned to view H. It falls slightly higher in the model than in Child’s view. We left this landmark out of the camera fit. The offset depends on the lens and on the points chosen.',
  C109: 'In Child’s photograph a vertical seam crosses a light surface inside the small arch to the right of the crest. The tone alone does not identify a material.',
  C110: 'We first left the small arches open to the sky. On seeing the closer view we tried recessed panels with a central joint. Branches obscure the left side. The two sides may have differed.',
  C111: 'Ohlmer shows a little pale peak in the distance through the doorway. In Child’s view an uneven wall obscures part of it. We modelled just enough to study the two outlines. The building, its distance and the extent of damage remain unknown.',
  C113: 'A pendant ornament hangs below the long ledge. Both Moore and Child show a round centre within a diamond shape, with a close row of slanting marks below.',
  C114: 'In both photographs the ornament lies to the lower right of the dark spot. We interpret the short sloping stone in Child’s view as resting on the ledge. We cannot identify this ledge with the channels now at Peking University.',
  C115: 'We carved seven ridges from the photograph and added an eighth to finish the edge. We inferred the support, loose stones and colour. We did not repeat this arrangement on the north stair.',
  C116: 'The Rat begins the south row and the Ox the north. Count west from the shell, alternating between the two rows. Each traditional hour spans two modern hours. The Rat straddles midnight and the Horse runs from 11 am to 1 pm.',
  C117: 'In the Toyo Bunko impression a bundle of lines curves from the flowers on the fountain towards the fourth figure in the south row. Both impressions show the same composition and give no independent measure of depth.',
  C118: 'Guo Daiheng describes all twelve jets converging on a flowerpot-shaped basin at noon. The Palace Museum mentions the pool. The account on page 182 of S036 draws attention to the plume above the central vessel. Overlapping lines leave the destination of each jet uncertain.',
  C119: 'We designed the dial and the pace of the cycle. In the court the jets fall into the pool and a plume rises from the centre. With the dial open we aim the jets into the raised bowl and omit the plume. The lighting stays as you set it. The dial does not represent a historical object.',
  C121: 'The engraving shows a low body and a lowered head. The spouting lion follows Guo Daiheng’s reading. We sculpted the brow, mane, teeth and paws by eye. The stone colour, depth of the mouth and thickness of the jet remain uncertain.',
  C122: 'Count the little sprays above their carved bases. Each inner row has two groups of five. Along each outer row we count six, four and five from the top down. The two impressions show the same composition.',
  C123: 'Three floral ornaments rise beside the foot of each inner stair. Round fruits, pointed leaves and a dotted disc appear above a shell and trailing leaves. A strip of water overlaps the middle ornament in the print.',
  C124: 'We read the dotted disc as a lotus seed head and linked the bases with curling leaves. A marble fragment pictured in the exhibition guide offers a comparison. Its original position, the depth of the carving, the symmetry and the species of the plants are uncertain.',
  C125: 'Beneath the paired fish, two inward curls enclose a heart-shaped leaf. Dots of different sizes lie between radiating veins. Vertical bands of scrollwork decorate the neck of the dish below.',
  C127: 'A marble carving excavated at Haiyantang has a fan, paired scrolls and two leaves that part below a bead. Entry A6 dates it to about 1756–59 and gives no original position.',
  C128: 'Glazed earthenware from the European Palaces came in several colours. The blue-violet and green examples with yellow accents in A3 have no recorded position on this façade.',
  C130: 'Below the fountain, a pendant hangs beneath a row of beads. Near x = 1626, y = 1545–1640 in the Palace Museum image, look for a fan, beads and hanging petals between two outward curls. They overlap the fountain on the page.',
  C131: 'We placed the pendant on the near rim, separate from the fountain. Short supports attach it to the scrolls on either side. The bead hangs clear of the stone. Change focus to test this reading of the overlap. The distance is unknown.',
  C132: 'Four fish point down the sloping ridges that face the pool. Look for eyes, parted mouths, curls by the gills, scales and raised tails ending at square blocks. Ovals and fans mark the centres of the two ridges.',
  C133: 'Three fish heads appear in each side view, at the right end of the north view and the left end of the south view. One faces us and two appear in profile. Neither print shows all four corners of a wing.',
  C134: 'We modelled only the four fish visible from the west. Five ribs suggest a fan on each ridge. Three small shapes rise above each block. The species, scale count, colours and identity of the ornaments are uncertain.',
  C135: 'A line of loops follows the curves above the entrance. Long petals fan out below. The small arches have a broad vertical line and fine hatching. Near the outer ends, tall vessel shapes overlap rounder ones.',
  C136: 'The broad vertical lines may be mullions. Similar lines divide the arches of the galleries in the side views. The finer lines might indicate latticework or simply shading.',
  C137: 'We chose nine curled petals with a row of beads below them and filled the small arches with latticework. The flowers, veins, reverse and position of the outer vessels are conjectural. The colours are imagined.',
  C139: 'Plate 10 shows many overlapping peaks beneath the shell. Lower stones meet the ripples at the front. The fountain and its plume obscure the middle. Both impressions show the same composition.',
  C140: 'Water may have spilled from the shell over the rocks into the pool. The commentary on plate 10, published in 1803, describes cascades all over the rocks. Guo Daiheng describes the shell overflowing into the pool. Neither reading establishes the precise routes.',
  C141: 'Here two curtains of water hit the rocks and break into rivulets. We chose the landing points, the stones, their surface and the volume of water. The paths follow our model. A different stack would send them elsewhere.',
  C142: 'A flower crowns each column flanking the door. Slender stems curl out on either side. Small leaves appear inside the scrolls. Broad petals open downwards below.',
  C143: 'We carved seven petals below the flower. The early photographs do not resolve the ornament. The side and back leaves, the depth of the curls and the yellow edging are conjectural. The flower has not been identified.',
  C144: 'The short balusters on the corner terraces narrow at each end. A horizontal line passes across them and through the gaps. It may belong to something behind them. Broader rectangular panels stand near the ends.',
  C145: 'We used the terrace as a guide for the inner stairs and landing. The balusters have round sections and a fine raised band. The square posts have plain recessed frames. The channels obscure much of the inner stair. Sections, counts and joints are conjectural.',
  C146: 'Two studies give different dates for the switch to a windlass at the eleven-bay building. The excavation report gives 1763. Zhang Lifang gives 1773. They cite different pages of the same 1991 compilation. We have not verified the original memorial or established two separate changes.',
  C148: 'The park reports that brickwork was added to support the four corners of the rammed-earth platform beneath the reservoir in 2016. This tells us nothing about the age of individual stones at the pool.',
  C147: 'An order of 1787 quoted by Zhang Lifang allowed hired labour for the first filling of the European Palaces’ waterworks each year. Garden staff were to top them up. It gives no daily timetable for Haiyantang.',
  C138: 'The contours of sleeves and robes vary from figure to figure. In the north row one figure folds its sleeves across the chest. Near the outer end of the south row a thin diagonal separates two sleeves. Some hands and knees remain hidden.',
  C129: 'An article links a type of flower-carved post to an upper balustrade in the south view. A piece carved on four faces may have stood alone. This does not place that motif on the west stairs.',
  C126: 'Guo Daiheng suggests the inner channels fed the main pool and the outer ones fed smaller pools. A reading published in 1803 mentions a triangular basin. The MIT essay mentions three basins below. The print does not show every connection.',
  C120: 'Pale trunks rise above the cornice in Ohlmer’s west view. Twigs overlap the shell. From Child’s oblique viewpoint our branches shift to the left of the shell. We cannot identify the same trees in both exposures. Their species, positions, season and colours are conjectural.',
  C112: 'In the photographic study, dust darkens the stone close to the ground. The foreground is largely hidden by plants. No water mark, paving pattern or date of deposition can be inferred from this colour.',
  C091: 'The two photographs from 2021 show mainly the inside of the pool. The grey path outside the rail lets us stand in the same place in all three views. Its width and finish have not been surveyed.',
  C081: 'Pilasters and floral ornaments divide the garden walls at both edges of the west view. The picture leaves parts of the walls hidden.',
};

const references: Record<string, string> = {
  S001: 'Palace Museum · West view, plate 10',
  S002: 'MIT · Lillian M. Li, Ruins & Memory, views H and I',
  S003: 'Tsinghua University · Reconstructing Yuanmingyuan',
  S004: 'Beijing Institute of Cultural Relics · Excavation report',
  S005: 'National Library of China · Two halls called Haiyantang',
  S006: 'Academia Sinica · Waterworks, fig. 9',
  S007: 'Lin, Xiao & Qin · The earthen platform',
  S008: 'He, Ma & Zhang · Digital Heritage',
  S009: 'Palace Museum · The fountains at Haiyantang',
  S010: 'Palace Museum · Chen Hui on the European Palaces',
  S011: 'Frontal view of the shell · 2011',
  S012: 'Side view of the carved stones · 2014',
  S013: 'Oblique view of the enclosure · 2019',
  S014: 'View across the dry basin · 17 February 2021',
  S015: 'Peking University · Water channels',
  S016: 'MIT · Lillian M. Li, The European Palaces',
  S017: 'National Museum of China · Rabbit and rat heads',
  S018: 'Christie’s · Collection preview, p. 4',
  S019: 'Christie’s · Ox head',
  S020: 'Christie’s · Monkey head',
  S021: 'The Beijing News · Five heads on display',
  S022: 'Science and Technology Daily · Horse head analysis',
  S023: 'Yuanmingyuan Park · Chinese details in the European Palaces',
  S024: 'Antoine Durand · Restitution des palais européens',
  S025: 'Palace Museum · A second album of engravings',
  S026: 'Liu Yang · The history of the ruins',
  S027: 'Second view of the basin · 17 February 2021',
  S028: 'West view of Haiyantang · 2013',
  S029: 'Maureen Warren · Ohlmer’s photographs, figs. 14.4–5',
  S030: 'Beijing Evening News · Zodiac display at the National Museum',
  S031: 'Sichuan Online · The history of the twelve heads',
  S032: 'MIT · The destruction of Yuanmingyuan',
  S033: 'Yuanmingyuan Park · The water clock at Haiyantang',
  S034: 'Cheng Guangyuan · West view in Forbidden City, June 2017, p. 160',
  S039: 'ambientCG · Rock 020, a modern texture',
  S036: 'Delatour · Essais, 1803, pp. 153, 166, 169 and 181–82',
  S040: 'Beijing Youth Daily via Xinhua · Study of the Horse casting',
  S041: 'China Daily · Oblique view of the Horse',
  S042: 'Xinhua · The Horse at Zhengjue Temple, 1 December 2020',
  S043: 'Visit Beijing · Three views of the Tiger',
  S044: 'Visit Beijing · Three views of the Pig',
  S045: 'CNR · The four heads exhibited in Macao, 2024',
  S048: 'Palace Museum · Seated zodiac figures in green jade',
  S049: 'Palace Museum · Zodiac animals in pale green jade',
  S046: 'Yuanmingyuan · Presentation of historic photographs, 2021',
  S047: 'The Paper · Two perspectives on an auctioned dragon head, 2018',
  S052: 'Tessier & Sarrou · Sale catalogue, lot 47',
  S053: 'The Beijing News · Group photograph with a dragon head',
  S054: 'INHA, France · Robert de Semallé and his collection',
  S055: 'Pedro Luengo · Yuanmingyuan in the eighteenth century, p. 203',
  S057: 'Jamie Carstairs · Moore’s view of Haiyantang, fig. 10, J-00413',
  S058: 'Guo Daiheng · How did the bronze animals work?',
  S059: 'China Photographic Publishing House · Photographs by Moore and Child',
  S060: 'Culture and Tourism China · Old photographs of Yuanmingyuan',
  S061: 'Régine Thiriez · Photographs of the European Palaces, pp. 91–94',
  S062: 'Jamie Carstairs · Charles Frederick Moore, attributions and corrections',
  S063: 'Smithsonian · James Riley Sever Collection, lantern slide 65, detail',
  S064: 'Smithsonian · Guide to the James Riley Sever collection, p. 1',
  S065: 'Hong Kong Observatory · The twelve branches and their modern equivalents, table 3',
  S067: 'Hong Kong Palace Museum · The Yuanmingyuan exhibition teaching guide, A3 and A6',
  S069: 'ambientCG · Marble 001, a modern texture',
  S070: 'ambientCG · Marble 025, a modern texture',
  S071: 'ambientCG · Plaster 004, a modern texture',
  S072: 'Toyo Bunko · Haiyantang from the north, plate 11',
  S075: 'Yuanmingyuan · Conservation of the reservoir platform, July 2016',
  S076: 'Yuanmingyuan · Visitor walkways at the European Palaces, May 2016',
  S074: 'Zhang Lifang · Work in the imperial gardens under the Qing',
  S073: 'Toyo Bunko · Haiyantang from the south, plate 13',
  S068: 'Summer Palace · A Yuanmingyuan stone in the Museum of Chinese Gardens and Landscape Architecture',
  S066: 'Toyo Bunko · West front of Haiyantang, plate 10, digital page 12',
  S056: 'Gilles Genest · Vegetation in the European gardens, p. 86',
  S050: 'Zhang Fuhe · The European Palaces and modern Chinese architectural history, fig. 2',
  S051: 'Palace Museum · Yuhua Ge, the Pavilion of Raining Flowers',
  S035: 'Terry Bennett · History of Photography in China, Chinese edition, fig. 5.15',
};

// Notes about one component often compare evidence from several periods.
const claimPeriods: Record<string, string> = {
  '2018 年拍卖与 2021 年公开旧照': '2018 sale and photograph published in 2021',
  '2019 年检测': 'Technical examination, 2019',
  '2023 年展陈': 'On display in 2023',
  出土构件著录: 'Excavated objects',
  传世实物著录: 'Catalogued objects',
  清代: 'Qing dynasty',
  乾隆图像层: 'Qianlong interpretation',
  '19 世纪照片层': '19th-century photographs',
  当代遗址观察层: 'Modern observations',
  三期对照: 'All three periods',
  '1992 年至当代': 'Since 1992',
  '2021 年照片与跨期推演': 'Comparison based on 2021 photographs',
  乾隆图版: 'Qianlong engraving',
  跨期比较: 'Across periods',
  乾隆二十八年: '1763, Qianlong year 28',
  '1860 年 10 月': 'October 1860',
};
const headNotes: Record<string, number[]> = {
  rat: [36, 34],
  rabbit: [36],
  ox: [74, 36, 34],
  monkey: [74, 36, 34],
  tiger: [75, 36],
  pig: [75, 36],
  horse: [73, 71, 85, 86, 35, 36],
  dragon: [37, 82, 83, 76],
};
export function evidence(
  phase: Phase,
  topic: Category,
  lang: Language,
  subject = '',
  photoStudy = false,
) {
  const animal = subject.split('.')[1] ?? '';
  const specific =
    photoStudy && subject === 'zodiac.dragon' ? [83, 82, 37, 76] : (headNotes[animal] ?? [37, 76]);
  const sequence =
    subject === 'ground'
      ? { qing: [88, 89, 68, 70, 77], photo: [90, 112, 80, 68, 70], site: [91, 62, 68, 70] }[phase]
      : phase === 'qing' && subject === 'rockery'
        ? [139, 140, 141, 4, 94, 102]
        : phase === 'qing' && subject === 'pool.lotus'
          ? [123, 127, 124, 126, 95, 122, 13, 64]
          : phase === 'qing' && subject === 'pool.pendant'
            ? [130, 131, 64, 45, 87, 13]
            : phase === 'qing' && subject === 'facade.roof'
              ? [135, 136, 137, 132, 133, 134, 15, 128, 38]
              : phase === 'qing' && subject === 'gutter.lion'
                ? [93, 94, 121, 122, 95, 126]
                : phase === 'qing' && subject === 'water.basin'
                  ? [45, 87, 130, 131, 117, 118, 119, 57, 9, 102, 49, 8, 67]
                  : topic === 'zodiac' && phase === 'qing' && animals[animal]
                    ? [...specific, 72, 5, 6, 7, 138, 37, 41, 65]
                    : (study[phase][topic] ?? []);
  return [...new Set(sequence)].map((n) => {
    const id = 'C' + String(n).padStart(3, '0');
    const claim = records.claims.find((c) => c.id === id)!;
    const grade = claim.grade as keyof typeof grades;
    const note =
      lang === 'en'
        ? translations[id]!
        : claim.statement + (claim.alternatives?.join(' ') ?? '') + claim.basis;
    return {
      id,
      grade,
      note,
      period: lang === 'en' ? claimPeriods[claim.period]! : claim.period,
      label: words(lang, grades[grade]),
      links: claim.sources.map((key) => {
        const source = records.sources.find((s) => s.id === key)!;
        return { key, href: source.locator, title: lang === 'zh' ? source.title : references[key]! };
      }),
    };
  });
}
