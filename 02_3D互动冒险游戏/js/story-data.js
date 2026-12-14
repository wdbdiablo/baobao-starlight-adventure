/* ==========================================================================
   story-data.js — 《抱抱一家：停电夜的星光大冒险》V2 正典定稿剧本（已通过关口 V2-A 签收）
   完全对齐 00_剧本与策划/3D冒险游戏策划案_星光停电夜.md 的 STORY_DATA_V2，
   严守全员称谓、人物性格边界与老外公三层视角无光水滴铁律！
   ========================================================================== */
(function (global) {
  'use strict';

  const CHAPTERS = {
    1: {
      id: 1,
      title: '第 1 章 · 雨夜客厅 · 手电寻踪',
      subtitle: '提着 3D 聚光手电在停电客厅扫照，找回 4 颗滚落的铜算盘珠。',
      zone: '雨夜客厅'
    },
    2: {
      id: 2,
      title: '第 2 章 · 钱虎银行 · 月光金库机关',
      subtitle: '推开挡路的 2 只大抱枕，旋转 2 面小铜镜，让月光照亮金库铜扣找回金色软圆牌！',
      zone: '钱虎银行'
    },
    3: {
      id: 3,
      title: '第 3 章 · 本草窗台与羊绒书房',
      subtitle: '沿 4 股草本香气找齐小小趴的手账页，再在暖陶壶前掌握蒸汽火候冲泡暖心茶。',
      zone: '本草书房'
    },
    4: {
      id: 4,
      title: '第 4 章 · 阁楼星夜天窗 · 全家大团圆',
      subtitle: '走上实木楼梯推开阁楼天窗，收集 8 颗星光记忆气泡，解锁 3D 自由摄影模式！',
      zone: '星夜阁楼'
    }
  };

  const SCRIPTS = {
    opening_blackout: [
      {
        speaker: 'qianhuhu', expr: 'idle',
        text: '钱虎银行初秋最洋气剪彩仪式，马上就要开始啦——哎呀，小毛斗你慢点！',
        focus: 'qianhuhu'
      },
      {
        speaker: 'xiaomaodou', expr: 'idle',
        text: '妹姑小心！妹妹桌边的手账要被风吹下去了，我塞个垫子接着——',
        focus: 'xiaomaodou'
      },
      {
        speaker: 'qianhuhu', expr: 'idle',
        text: '哇呀怎么突然停电了！轰隆一声惊雷全屋都黑啦——小毛斗你又把我的算盘撞翻啦！（黑暗中软爪轻拍了一下）',
        focus: 'qianhuhu', action: 'trigger_blackout'
      },
      {
        speaker: 'xiaomaodou', expr: 'cry',
        text: '呜……我不是故意捣乱的嘛，妹姑你又拍我……',
        focus: 'xiaomaodou'
      },
      {
        speaker: 'qianhuhu', expr: 'idle',
        text: '糟、糟了！我的金色软圆牌也滚不见了！这么黑去哪儿找呀！',
        focus: 'qianhuhu'
      },
      {
        speaker: 'xiaoxiaopa', expr: 'idle',
        text: '姑姑别急……我的草本手账页也被风吹散到书房那边了，咱们慢慢找吧。',
        focus: 'xiaoxiaopa'
      },
      {
        speaker: 'xiaomaodou', expr: 'calling',
        text: '（拉起红绳把胸前唯一透明无光水滴贴近耳边，偷偷瞄一眼黑暗里的爷爷奶奶）咳咳……喂，老外公吗？',
        focus: 'xiaomaodou'
      },
      {
        speaker: 'xiaomaodou', expr: 'calling',
        text: '家里停电好黑呀，妹姑的圆牌也滚丢了……你能不能借我们一点点星星照照路呀？',
        focus: 'xiaomaodou'
      },
      {
        speaker: 'boboge', expr: 'happy',
        text: '（停半拍，一本正经地接住）嗯……照这么看，你老外公那边信号挺稳呀。他说星星几分钟送到？',
        focus: 'boboge'
      },
      {
        speaker: 'beibeiji', expr: 'happy',
        text: '（弯眼温柔笑，把小手电递给小毛斗）星星大概在云彩后面堵车啦，来，先拿着奶奶这把小手电，帮妹姑把滚落的 4 颗铜算盘珠照回来吧。',
        focus: 'beibeiji'
      },
      {
        speaker: 'xiaomaodou', expr: 'idle',
        text: '嘿嘿，收到！有这束手电光，暗角落里的算盘珠一颗也躲不掉！',
        focus: 'xiaomaodou'
      }
    ],

    bead_found_lines: [
      '找到第 1 颗铜算盘珠啦！躲在抱枕缝里反光呢！',
      '第 2 颗在茶几底角！手电光一照就亮晶晶的！',
      '窗边抱枕旁找到第 3 颗！外面的雨好像比刚才小了一点点。',
      '4 颗铜算盘珠全找齐啦！客厅大暖灯准备亮灯！'
    ],

    ch1_complete: [
      {
        speaker: 'wangbaobao', expr: 'lantern',
        text: '小毛斗真棒！看爸爸把 1 号备用大暖灯点亮啦！找圆牌、捡手账、查电闸、热茶汤——全都包在我身上！',
        focus: 'wangbaobao', action: 'light_living'
      },
      {
        speaker: 'puffin', expr: 'command',
        text: '（长黑翅轻轻按住抱抱肩膀，蓝绿眼圈柔和带笑）王抱抱，先停半拍。你一共就两只爪子，打算怎么同时干四份活？',
        focus: 'puffin'
      },
      {
        speaker: 'wangbaobao', expr: 'sheepish',
        text: '嘿嘿……我刚才一着急，好像确实答应得有点太快啦。',
        focus: 'wangbaobao'
      },
      {
        speaker: 'puffin', expr: 'command',
        text: '分工来才最快！我和抱抱稳住客厅电源、准备阁楼绒毯；小毛斗去东边钱虎银行帮虎虎找金圆牌；西边本草窗台交给小小趴和爷爷奶奶照应，一会儿顺路也去搭把手！',
        focus: 'puffin'
      },
      {
        speaker: 'qianhuhu', expr: 'idle',
        text: '哥哥你听嫂子的就对了！小毛斗，快拿好手电跟我去东边钱虎银行！',
        focus: 'qianhuhu'
      }
    ],

    ch2_intro: [
      {
        speaker: 'qianhuhu', expr: 'idle',
        text: '你看，刚才一跳闸，这两只大毛线抱枕全滚到地上，把窗外那束月光也挡住啦！',
        focus: 'qianhuhu'
      },
      {
        speaker: 'xiaomaodou', expr: 'idle',
        text: '交给我吧妹姑！先把这两个软乎乎的大抱枕推回垫子位，再调好这两面小铜镜，把月光照进柜台底！',
        focus: 'xiaomaodou'
      },
      {
        speaker: 'qianhuhu', expr: 'idle',
        text: '行！只要能照出我的金色软圆牌，刚才你碰翻算盘的账就先记着不急算！',
        focus: 'qianhuhu'
      }
    ],

    ch2_complete: [
      {
        speaker: 'xiaomaodou', expr: 'happy',
        text: '找到了妹姑！你的金色软圆牌安安稳稳卡在毛线缓冲垫褶皱里，一点儿也没磕花！',
        focus: 'xiaomaodou', action: 'light_bank'
      },
      {
        speaker: 'qianhuhu', expr: 'idle',
        text: '咦……怎么垫子里还压着小小趴的厚本子？原来你刚才扑过来，不是故意捣乱，是想拿垫子护着书呀……',
        focus: 'qianhuhu'
      },
      {
        speaker: 'xiaomaodou', expr: 'idle',
        text: '对不起嘛妹姑，我动作太急把桌布勾歪了，下次我一定先看清再伸爪！',
        focus: 'xiaomaodou'
      },
      {
        speaker: 'qianhuhu', expr: 'ribbon',
        text: '（一把抱住金圆牌，嘴硬心软）哼！看在你算盘珠一颗没漏、圆牌也原封不动找回来的份上，今天功过相抵啦！',
        focus: 'qianhuhu'
      },
      {
        speaker: 'qianhuhu', expr: 'ribbon',
        text: '呐，我最洋气的剪彩金丝带就系在 2 号小暖灯上吧！亮堂堂的钱虎银行，正式恢复营业——走，咱们去西边帮小小趴和爷爷奶奶！',
        focus: 'qianhuhu'
      }
    ],

    ch3_intro: [
      {
        speaker: 'xiaoxiaopa', expr: 'idle',
        text: '哥哥、姑姑，你们来啦！风把我的四页草本手账吹进了书房角落，不过每页纸都沾着窗台小罐子里的清香呢。',
        focus: 'xiaoxiaopa'
      },
      {
        speaker: 'beibeiji', expr: 'happy',
        text: '爷爷奶奶已经把小泥炉温好啦，小毛斗你跟着小小趴闻着陈皮、桂花、红枣和薄荷的香味，把四页纸找齐吧。',
        focus: 'beibeiji'
      },
      {
        speaker: 'boboge', expr: 'happy',
        text: '找到手账，就能照着小小趴记的家常甜茶笔记，给全家人泡一壶暖身顺气热茶喽。',
        focus: 'boboge'
      }
    ],

    page_found_lines: [
      '这一页带着晒干陈皮的橘子清香，记着“秋夜饮温、理气舒怀”呢！',
      '好甜的桂花香！这页手账被风吹到了玻璃罐旁边。',
      '爷爷书房旁的是红枣暖香页！秋雨天放两片甜红枣最暖胃。',
      '薄荷清凉页也回来啦！四页草本手账一张不落，去暖陶壶前冲茶吧！'
    ],

    ch3_ready_tea: [
      {
        speaker: 'xiaoxiaopa', expr: 'happy',
        text: '奶奶在旁边照看着温水呢。当金色火候光圈缩进暖琥珀圈里时轻点一下，依次放进陈皮、桂花、红枣和薄荷叶呀！',
        focus: 'xiaoxiaopa'
      }
    ],

    ch3_complete: [
      {
        speaker: 'xiaoxiaopa', expr: 'tea',
        text: '好香呀！这壶家常陈皮桂花红枣温茶泡好啦！虽然中医书里好多字我还不懂，但我以后一定会慢慢学、认真学，把大家照顾得暖暖和和的。',
        focus: 'xiaoxiaopa', action: 'light_study'
      },
      {
        speaker: 'boboge', expr: 'happy',
        text: '（轻啜一口，一本正经点头）嗯，这口甜汤下肚，爷爷觉得比家里通了电还要亮堂三分。',
        focus: 'boboge'
      },
      {
        speaker: 'beibeiji', expr: 'happy',
        text: '瞧，3 号茶炉暖灯亮起来，外面的雨也停啦！听见没，爸爸妈妈在阁楼喊咱们上去看天窗呢！',
        focus: 'beibeiji'
      },
      {
        speaker: 'wangbaobao', expr: 'lantern',
        text: '大家快来东边实木楼梯上阁楼呀！停电夜的神秘礼物就在天窗外头！',
        focus: 'wangbaobao'
      }
    ],

    ch4_skylight_open: [
      {
        speaker: 'puffin', expr: 'happy',
        text: '雨彻底停了！抱抱，和爸爸一起使劲，咱们把阁楼大天窗推开！',
        focus: 'puffin', action: 'open_skylight'
      },
      {
        speaker: 'wangbaobao', expr: 'lantern',
        text: '哇——大家快抬头！因为全城停电没了路灯反光，整条银河居然清清楚楚落到咱们屋顶上啦！',
        focus: 'wangbaobao'
      },
      {
        speaker: 'qianhuhu', expr: 'ribbon',
        text: '太洋气了吧！今天宣布为钱虎银行史上最闪亮的星光茶话会！',
        focus: 'qianhuhu'
      },
      {
        speaker: 'xiaoxiaopa', expr: 'tea',
        text: '姑姑、爸爸妈妈、爷爷奶奶、哥哥，趁热喝一口桂花陈皮茶吧，暖手又暖心。',
        focus: 'xiaoxiaopa'
      },
      {
        speaker: 'xiaomaodou', expr: 'idle',
        text: '（低头摸摸胸前安静无光的透明水滴，小声嘀咕）嘿嘿……老外公，其实我刚才拿着传家宝打电话，是自己演的啦……怎么雨真停了，星星还真借了这么一大片呀？',
        focus: 'xiaomaodou'
      },
      {
        speaker: 'beibeiji', expr: 'happy',
        text: '（笑着往旁边挪出半个位置，把绒毯给每个孩子掖紧）因为心里惦记着家人的悄悄话呀，连秋夜的星星都会偏爱几分呢。',
        focus: 'beibeiji'
      },
      {
        speaker: 'boboge', expr: 'happy',
        text: '（举杯微笑）来，全家再挤近一点！停电夜，反倒是最亮堂的一夜。阁楼四周飘起了 8 颗闪亮的星光记忆，小毛斗快去把它们一一收齐吧！',
        focus: 'boboge'
      }
    ],

    ch4_ending: [
      {
        speaker: 'laowaigong', expr: 'cloud',
        text: '（镜头穿出阁楼天窗飞升入浩瀚银河与云海，屋里七位家人仍温暖笑闹、毫不知情，透明水滴安静无光）',
        focus: 'sky_climax', action: 'sky_pan'
      },
      {
        speaker: 'laowaigong', expr: 'cloud',
        text: '呵呵……傻小子，演得这么认真，连自己都差点信了呀。',
        focus: 'sky_climax'
      },
      {
        speaker: 'laowaigong', expr: 'cloud',
        text: '雨停了，这片星光，老外公就借你们多照一会儿路吧。一家人挤在一起暖暖和和的……就不怕黑喽。',
        focus: 'sky_climax'
      },
      {
        speaker: 'wangbaobao', expr: 'happy',
        text: '【主线通关！】全屋四盏暖灯与 8 颗星光记忆全部点亮！现在正式解锁「3D 自由摄影棚」——自由旋转 3D 镜头、切换队形表情、召唤流星雨，拍下 1920×1080 高清全家福保存相册！',
        focus: 'attic_group', action: 'unlock_photo_studio'
      }
    ],

    npc_chats: {
      wangbaobao: [
        { speaker: 'wangbaobao', expr: 'lantern', text: '小毛斗别急，有爸爸这个小太阳在，停电夜也能玩出大冒险的味道！' }
      ],
      puffin: [
        { speaker: 'puffin', expr: 'idle', text: '蓝绿眼圈看着你呢——别光顾着撞沙发抱枕玩，一步一步分工来，妈妈相信你！' }
      ],
      qianhuhu: [
        { speaker: 'qianhuhu', expr: 'idle', text: '叫妹姑我才不介意呢，只要别再把我算盘珠碰得到处乱滚就行！' }
      ],
      xiaoxiaopa: [
        { speaker: 'xiaoxiaopa', expr: 'happy', text: '陈皮理气、桂花温香、红枣清甜，姑姑、爷爷奶奶和哥哥喝了肯定暖乎乎的！' }
      ],
      boboge: [
        { speaker: 'boboge', expr: 'happy', text: '爷爷这件拼色羊绒衫暖和着呢，慢慢探索，楼梯扶手稳得很。' }
      ],
      beibeiji: [
        { speaker: 'beibeiji', expr: 'happy', text: '奶奶送你的透明水滴吊坠好好戴着呀，一家人心里惦记着彼此，比什么都亮堂。' }
      ]
    }
  };

  // 8 颗星光记忆气泡（完全同步签收定稿 STORY_DATA_V2）
  const STAR_MEMORIES = [
    {
      title: '星光记忆 ① · 小太阳的宽肩膀',
      speaker: 'wangbaobao',
      text: '王抱抱总是那个第一个跳出来说“别怕，全包在我身上”的大狗狗。虽然一听 puffin 叫名字就会心虚停半拍，但他那颗永远抢着照亮大家的暖热心肠，就是家里永不跳闸的小太阳。'
    },
    {
      title: '星光记忆 ② · 温柔的定海神针',
      speaker: 'puffin',
      text: 'puffin 说话干脆、做事有劲，三言两语就能把一团乱的停电夜理得井井有条。蓝绿眼圈里藏着的从不是凶巴巴的责备，而是稳稳托住丈夫和两个孩子的笃定与爱。'
    },
    {
      title: '星光记忆 ③ · 最洋气的金丝带',
      speaker: 'qianhuhu',
      text: '爱漂亮的小财迷钱虎虎，把留给金库剪彩的最洋气金丝带系在了应急暖灯上。她从不介意小毛斗叫她“妹姑”，因为嘴硬心软的好朋友，永远记得替对方把耷拉的耳朵轻轻抚平。'
    },
    {
      title: '星光记忆 ④ · 无光却滚烫的水滴',
      speaker: 'xiaomaodou',
      text: '奶奶送的透明水滴从不会发光，也没有通话法力。小毛斗自己明明知道是在演戏，却在最黑的时刻悄悄替妹姑的圆牌和妹妹的手账许愿——调皮鬼藏在恶作剧底下的，是对一家人满满的牵挂。'
    },
    {
      title: '星光记忆 ⑤ · 陈皮与桂花的小梦想',
      speaker: 'xiaoxiaopa',
      text: '乖巧的小小趴现在还不懂深奥的医理，也不当什么小神医。但她认真记下每一页草本香气，在一杯温热的陈皮桂花红枣茶里，悄悄种下以后想学中医、温暖守护家人的小小愿望。'
    },
    {
      title: '星光记忆 ⑥ · 停半拍的爷爷默契',
      speaker: 'boboge',
      text: '穿拼色蓝羊绒衫的波波哥爷爷，总爱先一本正经停半拍，再稳稳接住小毛斗煞有介事的“星光来电”。长大以后才懂，那半秒不戳穿的停顿，是长辈给童年最体面的温柔。'
    },
    {
      title: '星光记忆 ⑦ · 永远留出的半个座位',
      speaker: 'beibeiji',
      text: '戴着细金框眼镜、穿冰蓝半高领羊绒衫的焙焙鸡奶奶，永远第一个发现谁落在灯光外，先默默往旁挪出半个位置，笑着朝对方招手。她送给小毛斗的透明水滴，牵起了三代人最柔的念想。'
    },
    {
      title: '星光记忆 ⑧ · 停电换来的整片银河',
      speaker: 'laowaigong',
      text: '如果没有这场初秋暴雨和突然跳闸，一家人或许不会挤在阁楼绒毯上喝着热茶仰望银河。原来只要七口人彼此挨着、点亮心底那盏小暖灯，再黑的夜也会变成闪闪发光的星光奇遇。'
    }
  ];

  const TEA_INGREDIENTS = [
    { name: '陈皮', desc: '温和理气 · 橘香打底', color: '#ff9d47', speed: 1.05 },
    { name: '桂花', desc: '秋夜甜香 · 轻润舒心', color: '#ffd859', speed: 1.18 },
    { name: '红枣', desc: '甘润回甜 · 驱散雨寒', color: '#f25c66', speed: 1.24 },
    { name: '薄荷', desc: '点睛清韵 · 满室生香', color: '#58d69c', speed: 1.30 }
  ];

  global.V2StoryData = {
    CHAPTERS,
    SCRIPTS,
    STAR_MEMORIES,
    TEA_INGREDIENTS
  };
})(window);
