import type { Word } from '../types'
import { wordPictureFor } from './wordPictures'

// 图卡只教画面中的名词义。例句与搭配独立编写，原词条和复习 ID 保持不变。
type PictureLesson = [meaning: string, example: string, exampleCn: string, phrase: string, translation: string]
export const PICTURE_LESSONS: Record<string, PictureLesson> = {
  tiger: ['老虎', 'The tiger has black stripes.', '老虎身上有黑色条纹。', 'a tiger cub', '一只小老虎'],
  panda: ['大熊猫', 'The panda eats bamboo.', '大熊猫吃竹子。', 'a giant panda', '一只大熊猫'],
  zebra: ['斑马', 'A zebra runs across the grass.', '一匹斑马跑过草地。', 'a baby zebra', '一匹小斑马'],
  rabbit: ['兔子', 'My rabbit has long ears.', '我的兔子有长长的耳朵。', 'a white rabbit', '一只白兔'],
  swan: ['天鹅', 'A swan swims across the lake.', '一只天鹅游过湖面。', 'a white swan', '一只白天鹅'],
  donkey: ['驴', 'The donkey carries two bags.', '那头驴驮着两个袋子。', 'ride a donkey', '骑驴'],
  frog: ['青蛙', 'A frog jumps into the pond.', '一只青蛙跳进池塘。', 'a green frog', '一只绿色的青蛙'],
  owl: ['猫头鹰', 'An owl calls at night.', '夜里有只猫头鹰在叫。', 'a snowy owl', '一只雪鸮'],
  fox: ['狐狸', 'The fox has a long tail.', '狐狸有一条长尾巴。', 'a red fox', '一只赤狐'],
  deer: ['鹿', 'A deer stops by the river.', '一只鹿在河边停了下来。', 'a herd of deer', '一群鹿'],
  duck: ['鸭子', 'A duck swims under the bridge.', '一只鸭子从桥下游过。', 'a wild duck', '一只野鸭'],
  tortoise: ['陆龟', 'The tortoise walks very slowly.', '陆龟走得很慢。', 'a giant tortoise', '一只巨型陆龟'],
  strawberry: ['草莓', 'I put a strawberry on my yogurt.', '我在酸奶上放了一颗草莓。', 'strawberry ice cream', '草莓冰淇淋'],
  cherry: ['樱桃', 'A red cherry sits on the cake.', '蛋糕上有一颗红樱桃。', 'a red cherry', '一颗红樱桃'],
  pear: ['梨', 'We share a pear after lunch.', '午饭后我们分着吃了一个梨。', 'a ripe pear', '一个熟透的梨'],
  peach: ['桃子', 'This peach smells sweet.', '这个桃子闻起来很香甜。', 'a juicy peach', '一个多汁的桃子'],
  melon: ['甜瓜', 'We cut the melon in half.', '我们把甜瓜切成两半。', 'a slice of melon', '一片甜瓜'],
  mushroom: ['蘑菇', 'A mushroom grows under the tree.', '树下长着一朵蘑菇。', 'mushroom soup', '蘑菇汤'],
  carrot: ['胡萝卜', 'I put a carrot in the soup.', '我在汤里放了一根胡萝卜。', 'carrot juice', '胡萝卜汁'],
  pumpkin: ['南瓜', 'The pumpkin is big and round.', '这个南瓜又大又圆。', 'pumpkin pie', '南瓜派'],
  rainbow: ['彩虹', 'We see a rainbow after the rain.', '雨后我们看见了一道彩虹。', 'a bright rainbow', '一道鲜艳的彩虹'],
  kite: ['风筝', 'My kite flies high in the sky.', '我的风筝在天上飞得很高。', 'fly a kite', '放风筝'],
  rose: ['玫瑰花', 'A pink rose grows by the gate.', '大门旁长着一朵粉色玫瑰。', 'a red rose', '一朵红玫瑰'],
  leaf: ['树叶', 'A leaf falls into my hand.', '一片树叶落到我手里。', 'a green leaf', '一片绿叶'],
  broom: ['扫帚', 'I sweep the floor with a broom.', '我用扫帚扫地。', 'a bamboo broom', '一把竹扫帚'],
  kettle: ['烧水壶', 'The water in the kettle is hot.', '水壶里的水很烫。', 'an electric kettle', '一个电热水壶'],
  pail: ['提桶', 'I fill the pail with sand.', '我把提桶装满沙子。', 'a pail of water', '一桶水'],
  spade: ['铲子', 'We dig a hole with a spade.', '我们用铲子挖了一个坑。', 'a garden spade', '一把园艺铲'],
  ruler: ['直尺', 'I draw a line with my ruler.', '我用直尺画一条线。', 'a wooden ruler', '一把木尺'],
  chalk: ['粉笔', 'I draw a star with chalk.', '我用粉笔画了一颗星星。', 'a piece of chalk', '一支粉笔'],
  clock: ['钟', 'The clock on the wall says ten.', '墙上的钟指着十点。', 'a wall clock', '一座挂钟'],
  camera: ['照相机', 'I take a photo with my camera.', '我用照相机拍了一张照片。', 'a digital camera', '一台数码相机'],
  lamp: ['灯', 'The lamp is next to my bed.', '灯在我的床边。', 'a desk lamp', '一盏台灯'],
  mirror: ['镜子', 'I smile at myself in the mirror.', '我对着镜子里的自己微笑。', 'look in the mirror', '照镜子'],
  violin: ['小提琴', 'My sister plays the violin.', '我姐姐拉小提琴。', 'play the violin', '拉小提琴'],
  trumpet: ['小号', 'Ben plays the trumpet in a band.', '本在乐队里吹小号。', 'play the trumpet', '吹小号'],
  eagle: ['雕（大型猛禽）', 'An eagle flies over the mountain.', '一只雕飞过山顶。', 'a golden eagle', '一只金雕'],
  hare: ['野兔', 'A hare runs across the field.', '一只野兔跑过田野。', 'a brown hare', '一只棕色的野兔'],
  sparrow: ['麻雀', 'A sparrow lands on the fence.', '一只麻雀落在篱笆上。', 'a little sparrow', '一只小麻雀'],
  camel: ['骆驼', 'A camel walks on the sand.', '一头骆驼走在沙地上。', 'ride a camel', '骑骆驼'],
  goose: ['鹅', 'The goose spreads its wings.', '那只鹅张开翅膀。', 'a white goose', '一只白鹅'],
  hen: ['母鸡', 'Our hen lays an egg every day.', '我家的母鸡每天都下一个蛋。', 'a brown hen', '一只棕色的母鸡'],
  lamb: ['小羊', 'The lamb stays close to its mother.', '小羊紧跟着妈妈。', 'a newborn lamb', '一只刚出生的小羊'],
  ant: ['蚂蚁', 'An ant carries a tiny seed.', '一只蚂蚁搬着一粒小种子。', 'an ant nest', '一个蚁巢'],
  spider: ['蜘蛛', 'A spider makes a web.', '一只蜘蛛在织网。', 'a spider web', '一张蜘蛛网'],
  pigeon: ['鸽子', 'A pigeon sits on the roof.', '一只鸽子停在屋顶上。', 'a grey pigeon', '一只灰鸽子'],
  crow: ['乌鸦', 'The crow picks up a nut.', '乌鸦叼起一颗坚果。', 'a black crow', '一只黑乌鸦'],
  hawk: ['鹰', 'A hawk circles above the trees.', '一只鹰在树梢上空盘旋。', 'a young hawk', '一只幼鹰'],
  cabbage: ['卷心菜', 'We grow cabbage in our garden.', '我们在菜园里种卷心菜。', 'a head of cabbage', '一棵卷心菜'],
  cucumber: ['黄瓜', 'I add cucumber to my sandwich.', '我在三明治里加了黄瓜。', 'a slice of cucumber', '一片黄瓜'],
  turnip: ['芜菁', 'We pull a turnip out of the ground.', '我们从地里拔出一棵芜菁。', 'turnip soup', '芜菁汤'],
  radish: ['小萝卜', 'This radish is red outside.', '这个小萝卜的外皮是红的。', 'a red radish', '一个红皮小萝卜'],
  berry: ['浆果', 'The little bird finds a berry.', '小鸟找到了一颗浆果。', 'a wild berry', '一颗野生浆果'],
  lime: ['青柠', 'I squeeze a lime into my water.', '我往水里挤了些青柠汁。', 'lime juice', '青柠汁'],
  biscuit: ['饼干', 'I have a biscuit with my milk.', '我喝牛奶时吃了一块饼干。', 'a chocolate biscuit', '一块巧克力饼干'],
  hamburger: ['汉堡包', 'I have a hamburger for lunch.', '我午饭吃了一个汉堡包。', 'a beef hamburger', '一个牛肉汉堡包'],
  pudding: ['布丁', 'We make pudding with milk.', '我们用牛奶做布丁。', 'chocolate pudding', '巧克力布丁'],
  sausage: ['香肠', 'Dad cuts the sausage into slices.', '爸爸把香肠切成片。', 'a grilled sausage', '一根烤香肠'],
  porridge: ['粥', 'My porridge is still hot.', '我的粥还很烫。', 'a bowl of porridge', '一碗粥'],
  jam: ['果酱', 'I spread jam on my toast.', '我把果酱抹在烤面包上。', 'strawberry jam', '草莓酱'],
  cupboard: ['碗柜', 'The bowls are in the cupboard.', '碗都放在碗柜里。', 'a kitchen cupboard', '一个厨房碗柜'],
  fridge: ['冰箱', 'The milk is in the fridge.', '牛奶在冰箱里。', 'open the fridge', '打开冰箱'],
  lantern: ['灯笼', 'A lantern hangs by the door.', '门边挂着一盏灯笼。', 'a paper lantern', '一盏纸灯笼'],
  chimney: ['烟囱', 'Smoke rises from the chimney.', '烟从烟囱里升起。', 'a brick chimney', '一座砖砌的烟囱'],
  balcony: ['阳台', 'We grow flowers on our balcony.', '我们在阳台上种花。', 'on the balcony', '在阳台上'],
  quilt: ['被子', 'My quilt keeps me warm.', '我的被子让我很暖和。', 'a warm quilt', '一床暖和的被子'],
  mug: ['马克杯', 'My mug has a blue handle.', '我的马克杯有一个蓝色的把手。', 'a mug of milk', '一大杯牛奶'],
  scarf: ['围巾', 'I wear a scarf in winter.', '我冬天戴围巾。', 'a wool scarf', '一条羊毛围巾'],
  waterfall: ['瀑布', 'We can hear the waterfall from here.', '我们在这里能听到瀑布的声音。', 'a tall waterfall', '一道很高的瀑布'],
  volcano: ['火山', 'We see a volcano on the island.', '我们看到岛上有一座火山。', 'an active volcano', '一座活火山'],
  meadow: ['草地', 'Yellow flowers cover the meadow.', '草地上开满了黄花。', 'a grassy meadow', '一片绿草地'],
  sunrise: ['日出', 'We watch the sunrise together.', '我们一起看日出。', 'before sunrise', '日出之前'],
}

export function pictureLesson(word: Word): Word | undefined {
  const entry = PICTURE_LESSONS[word.word.trim().toLowerCase()]
  if (!Array.isArray(entry) || !wordPictureFor(word.word)) return
  const [meaning, example, exampleCn, phrase, translation] = entry
  return { ...word, meaning, example, exampleCn, pos: 'noun', phrases: [{ phrase, translation }] }
}

export function picturePool(words: Word[]): Word[] {
  const lessons: Word[] = []
  for (const word of words) {
    const lesson = pictureLesson(word)
    if (lesson) lessons.push(lesson)
  }
  return lessons
}

// 离线时即使只缓存了一张图卡，仍可从随应用发布的教案中选取干扰释义。
export const PICTURE_MEANINGS = Object.values(PICTURE_LESSONS).map(([meaning]) => meaning)
