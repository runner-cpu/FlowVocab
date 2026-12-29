import type { Chapter } from '../types'

// 阅读·故事图书馆（分级英文原创故事，配按需中文译文与考点题）
export const CHAPTERS: Chapter[] = [
  {
    id: 'ch1',
    title: '校园谜团',
    intro: 'A1/A2 · 你在图书馆整理旧书时，地下室传来奇怪的敲击声，一起读英文线索解开谜题。',
    start: 'n0',
    nodes: {
      n0: {
        id: 'n0',
        text: 'It is late in the afternoon, and the school library is almost empty. Before you close your bag, you hear a soft knock from the basement below the stairs. You pick up a small lamp and walk down carefully.',
        textCn: '傍晚时分，学校图书馆几乎空了。就在你合上书包前，楼梯下的地下室传来一阵轻轻的敲击声。你拿起一盏小灯，小心翼翼地走下去。',
        choices: [{ label: '走下地下室', next: 'n1' }]
      },
      n1: {
        id: 'n1',
        text: 'The heavy door of the basement is locked. A folded note lies under the door: "The key waits on the third floor." Next to the wooden door stands an old iron gate.',
        textCn: '厚重的地下室木门锁着。门下压着一张折叠的字条：“钥匙在三楼等着你。”木门旁边还有一道老旧的铁门。',
        choices: [
          {
            label: '去三楼找钥匙', next: 'n2a',
            quiz: { prompt: 'According to the passage, what state is the basement door in?', options: ['It is wide open', 'It is locked', 'It is broken', 'It is missing'], answer: 1, explain: '原文写 "The heavy door of the basement is locked"，门当时是锁着的。' }
          },
          {
            label: '试着查看铁门', next: 'n2b',
            quiz: { prompt: 'In this story, what does the word "basement" mean?', options: ['地下室', '图书馆', '天花板', '走廊'], answer: 0, explain: 'basement = 地下室，文中提到它位于楼梯下方（below the stairs）。' }
          }
        ]
      },
      n2a: {
        id: 'n2a',
        text: 'On the third floor, you find an old book called Secrets of the School. One corner is folded down, and a penciled line reads: "The key rests where books never sleep." You smile and think of the room that stays open day and night.',
        textCn: '来到三楼，你在书架上发现一本旧书《校园的秘密》。其中一页折着角，上面用铅笔写着：“钥匙藏在书籍从不入睡的地方。”你笑了笑，想到了那间昼夜开放的房间。',
        choices: [
          {
            label: '按书上的提示去找', next: 'n3a',
            quiz: { prompt: 'What does "where books never sleep" most likely refer to?', options: ['The dark basement', 'The 24-hour study room', 'The folded note', 'The third-floor stairs'], answer: 1, explain: '“书籍从不入睡的地方”呼应后文 stays open day and night，即 24 小时自习室。' }
          }
        ]
      },
      n2b: {
        id: 'n2b',
        text: 'You push the iron gate, but it does not move at all. Then you notice a crooked painting on the wall. Behind the frame hides a small wooden box.',
        textCn: '你推了推铁门，但它纹丝不动。这时你注意到墙上一幅画有些歪斜（crooked），画框后面藏着一个小木盒。',
        choices: [{ label: '打开木盒', next: 'n3b' }]
      },
      n3a: {
        id: 'n3a',
        text: 'Under a quiet shelf in the 24-hour study room, you find a bright brass key. Back in the basement, the lock clicks open. Inside is a yellowed letter telling the founding story of the school!',
        textCn: '在 24 小时自习室安静的书架下，你找到了一把发亮的铜钥匙。回到地下室打开锁，里面是一封泛黄的信，记录着学校的建校历史（founding story）！',
        choices: [
          {
            label: '完成本章', next: 'end-a',
            quiz: { prompt: 'What is the main idea of this chapter?', options: ['An adventure solving a school mystery', 'How to repair an iron gate', 'Rules for borrowing library books', 'How to draw a map'], answer: 0, explain: '全文围绕发现声音、阅读线索、找到钥匙并揭开建校书信展开，是一次校园解谜冒险。' }
          }
        ]
      },
      n3b: {
        id: 'n3b',
        text: 'Inside the wooden box are an old photograph and a hand-drawn map. The map points straight to the 24-hour study room. Following the route, you find the brass key and solve the mystery!',
        textCn: '木盒里是一张旧照片和一张手绘地图。地图直指 24 小时自习室。顺着路线，你找到了铜钥匙，解开了谜团！',
        choices: [{ label: '完成本章', next: 'end-b' }]
      },
      'end-a': { id: 'end-a', text: 'Great job! You finished Chapter 1 and met key words in context: basement, note, crooked, founding.', textCn: '恭喜完成第一章「校园谜团」！你在语境中学到了词汇：basement, note, crooked, founding。', choices: [] },
      'end-b': { id: 'end-b', text: 'Well done! Careful observation helped you uncover the hidden map and finish Chapter 1.', textCn: '恭喜完成第一章！细心观察帮助你发现了隐藏地图。', choices: [] }
    }
  },
  {
    id: 'ch2',
    title: '科创展风波',
    intro: 'B1 · 学校科创展即将开场，你们的可再生能源涡轮机模型却突然停转了……',
    start: 'n0',
    nodes: {
      n0: {
        id: 'n0',
        text: 'Only two hours remain before the science fair begins. At your booth, the wind turbine model refuses to spin. Your teammate Lily checks the battery while your teacher reminds you that the demonstration starts soon.',
        textCn: '距离科创展开始只剩两个小时。你们的展台前，风力涡轮机模型一动不动。队友 Lily 检查着电池，老师则提醒你们展示马上就要开始了。',
        choices: [{ label: '检查涡轮机', next: 'n1' }]
      },
      n1: {
        id: 'n1',
        text: 'You open the plastic cover and spot a loose wire on the motor. Once reconnected, the blades will spin again. Just then, Lily asks: "Should we attach a small solar panel first so our renewable project stands out?"',
        textCn: '你打开外壳，发现电机上有一根线松脱了。只要重新接好，叶片就能恢复转动。就在这时，Lily 问：“要不要先加装一块太阳能板，让我们的可再生能源项目更有亮点？”',
        choices: [
          {
            label: '先修好电机', next: 'n2a',
            quiz: { prompt: 'What did the teacher remind the team about?', options: ['The demonstration starts soon', 'The battery is completely dead', 'The judges have already left', 'The booth must be moved'], answer: 0, explain: '原文写 "your teacher reminds you that the demonstration starts soon"（展示即将开始）。' }
          },
          {
            label: '先加太阳能板', next: 'n2b'
          }
        ]
      },
      n2a: {
        id: 'n2a',
        text: 'You reconnect the wire quickly, and the turbine spins smoothly with plenty of time left. Now you have enough space to add the solar panel and make the design stronger.',
        textCn: '你迅速接好电线，涡轮机平稳地转了起来，还剩不少时间。现在你从容地加装了太阳能板，让设计更加完善。',
        choices: [{ label: '加装太阳能板', next: 'n3a' }]
      },
      n2b: {
        id: 'n2b',
        text: 'When you try to mount the solar panel, you realize the wire slot is blocked. You have to stop and fix the motor first, leaving just minutes to polish your presentation.',
        textCn: '当你尝试安装太阳能板时，才发现接线槽被挡住了。只好停下来先修电机，只剩几分钟来润色（polish）展示内容。',
        choices: [
          {
            label: '快速排练展示', next: 'n3b',
            quiz: { prompt: 'What does "polish" mean in "polish your presentation"?', options: ['打磨 / 润色', '抛弃', '拆解', '推迟'], answer: 0, explain: 'polish the presentation 意为“润色、完善展示内容”。' }
          }
        ]
      },
      n3a: {
        id: 'n3a',
        text: 'With the solar panel in place, the model generates extra power under the lamps. The judges praise your clear innovation and teamwork, awarding your group first prize!',
        textCn: '装上太阳能板后，模型在灯光下发出了更多电量。评委们称赞了你们的创新与协作，将一等奖颁给了你们团队！',
        choices: [
          {
            label: '完成本章', next: 'end-a',
            quiz: { prompt: 'Why did the team win first prize?', options: ['They fixed the core problem first and then added innovation', 'They had the largest booth', 'They spoke longer than other teams', 'They replaced the whole model'], answer: 0, explain: '团队先解决电机故障，再加装太阳能板创新，兼顾稳健与亮点。' }
          }
        ]
      },
      n3b: {
        id: 'n3b',
        text: 'You rehearse your explanation calmly and clearly. Impressed by your composure under pressure, the judges present your team with an Excellence Award.',
        textCn: '你冷静清晰地排练了一遍讲解。评委们欣赏你们在压力下的沉着表现，授予团队优秀奖。',
        choices: [{ label: '完成本章', next: 'end-b' }]
      },
      'end-a': { id: 'end-a', text: 'Chapter 2 complete! Context words explored: turbine, renewable, innovation, judge.', textCn: '恭喜完成第二章「科创展风波」！语境词汇：turbine, renewable, innovation, judge。', choices: [] },
      'end-b': { id: 'end-b', text: 'Chapter 2 complete! Staying calm under pressure carried your presentation across the finish line.', textCn: '恭喜完成第二章！你学会了冷静应对突发状况。', choices: [] }
    }
  },
  {
    id: 'ch3',
    title: '灯塔守夜人',
    intro: 'B2 · 你在微光港担任志愿守夜人，午夜刚过，灯塔警报响起，一艘暗灯货船正驶向礁石区……',
    start: 'n0',
    nodes: {
      n0: {
        id: 'n0',
        text: 'Just past midnight, the lighthouse alarm rings and the rotating beacon suddenly stops. Across the dark water, an unlit cargo vessel drifts toward the reef. The final page of the logbook reads: "Spare bulb inside the north iron cabinet; key hangs behind the door."',
        textCn: '午夜刚过，灯塔警报响起，旋转灯标突然停转。漆黑海面上，一艘没开灯的货船正漂向礁石区。值班日志最后一页写着：“备用灯泡在北墙铁柜里，钥匙挂在门后。”',
        choices: [{ label: '先看日志', next: 'n1' }]
      },
      n1: {
        id: 'n1',
        text: 'You rush behind the door and grab a heavy ring of keys, but sea spray has blurred every paper tag. Outside the glass, the silent vessel edges closer to the hidden reef.',
        textCn: '你冲到门后抓起一串沉甸甸的钥匙，但海水已经把每张纸标签泡得模糊不清。窗外，那艘寂静的货船正一点点逼近暗礁区。',
        choices: [
          {
            label: '先找钥匙再修灯', next: 'n2a',
            quiz: { prompt: 'What first alerted the volunteer keeper at midnight?', options: ['A loud ship horn', 'The lighthouse alarm rang', 'A storm broke the window', 'Someone knocked on the door'], answer: 1, explain: '原文开头写 "Just past midnight, the lighthouse alarm rings"（灯塔警报响了）。' }
          },
          {
            label: '先用手电向货船发信号', next: 'n2b',
            quiz: { prompt: 'In this maritime context, what does "vessel" mean?', options: ['船只', '花瓶', '容器盖子', '河流'], answer: 0, explain: 'vessel 在航海语境中指“船只”，日常也可指“容器”。' }
          }
        ]
      },
      n2a: {
        id: 'n2a',
        text: 'The third key unlocks the north cabinet, revealing the spare bulb. You climb the narrow ladder to the lantern room, fit the bulb, and restore the beacon. The cargo vessel immediately alters its course away from the reef.',
        textCn: '第三把钥匙打开了北墙铁柜，里面正是备用灯泡。你爬上窄梯进入灯室换上新灯泡，灯标重新亮起，货船立刻调整了航向避开暗礁。',
        choices: [
          {
            label: '记录日志', next: 'n3a',
            quiz: { prompt: 'What did the cargo vessel do after the beacon turned back on?', options: ['Sped toward the reef', 'Altered its course immediately', 'Stopped its engine completely', 'Turned off its radio'], answer: 1, explain: '原文写 "The cargo vessel immediately alters its course"（立刻调整了航向）。' }
          }
        ]
      },
      n2b: {
        id: 'n2b',
        text: 'You flash your torch in three short, three long, three short pulses: the international SOS distress signal. The vessel flashes back and slowly turns aside, giving you crucial minutes to unlock the cabinet and repair the beacon.',
        textCn: '你用手电连打三短三长三短，国际通用的 SOS 求救信号。货船立刻回灯并缓缓转向，为你争取到了关键的几分钟去取钥匙修好灯标。',
        choices: [
          {
            label: '记录日志', next: 'n3b',
            quiz: { prompt: 'What signal did you flash with the torch?', options: ['A harbor welcome signal', 'A distress signal (SOS)', 'A supply request', 'A weather forecast'], answer: 1, explain: '三短三长三短（three short, three long, three short）是国际通用的 SOS 求救信号。' }
          }
        ]
      },
      n3a: {
        id: 'n3a',
        text: 'At dawn, the veteran keeper reads your logbook and nods: "A true keeper must read the record carefully before guarding the light." You sign your name at the bottom as the harbor\'s newest student volunteer.',
        textCn: '天亮时，老守夜人翻看你的日志点了点头：“真正的守塔人，先要读得懂记录，才守得住光。”你在日志末尾签下名字，成为微光港最新的学生志愿者。',
        choices: [
          {
            label: '完成本章', next: 'end-a',
            quiz: { prompt: 'What does the veteran keeper believe comes first for a lighthouse keeper?', options: ['Physical strength', 'Reading the record carefully', 'Knowing every captain', 'Swimming in rough seas'], answer: 1, explain: '老守夜人说 "must read the record carefully before guarding the light"（先读懂记录，再守住光）。' }
          }
        ]
      },
      n3b: {
        id: 'n3b',
        text: 'Once docked, the captain thanks you personally: their radio had failed in the fog, and your light signal kept the whole crew safe. The veteran keeper smiles: "You made the right call tonight."',
        textCn: '货船靠港后，船长亲自前来道谢：他们的无线电在雾中失灵了，是你的灯光信号保住了全船人的安全。老守夜人微笑着说：“今晚你做出了正确的决定。”',
        choices: [{ label: '完成本章', next: 'end-b' }]
      },
      'end-a': { id: 'end-a', text: 'Chapter 3 complete! Maritime words mastered in context: vessel, logbook, beacon, reef.', textCn: '恭喜完成第三章「灯塔守夜人」！语境词汇：vessel, logbook, beacon, reef。', choices: [] },
      'end-b': { id: 'end-b', text: 'Chapter 3 complete! Quick thinking and clear signaling guided the vessel safely to port.', textCn: '恭喜完成第三章！冷静判断与清晰信号帮货船安全靠港。', choices: [] }
    }
  }
]
