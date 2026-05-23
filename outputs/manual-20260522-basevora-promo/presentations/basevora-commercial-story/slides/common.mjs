const C = {
  ink: '#071f23',
  ink2: '#0c3436',
  paper: '#f4faf8',
  mist: '#dfeeed',
  line: '#9ab8b4',
  green: '#8be47a',
  jade: '#1e8b73',
  gold: '#d9b766',
  red: '#c95d4b',
  text: '#102427',
  muted: '#607677',
  white: '#f8fffb'
};
const slides = [
  { k:'01', eyebrow:'BASEVORA / COMMERCIAL PILOT', title:'中国 AI 产品团队的后端与交付总控台', sub:'把项目 API、数据表、认证短信、OSS、AI 中转、支付和上线交接放进一个可运营的私有控制台。', rail:['Demo 到交付','国内云资源','付费试点'] },
  { k:'02', eyebrow:'WHY NOW', title:'AI 应用不是缺 Demo，缺的是能在国内交付的生产链路', sub:'模型调用只是开始。真正卡住上线的，是认证、短信、文件、密钥、支付、备份、客户交接和成本边界。', rail:['短信实名与模板','OSS 与域名备案','Token 成本控制'] },
  { k:'03', eyebrow:'PLATFORM MAP', title:'Basevora 把交付链路压成一张控制台', sub:'开发者面对的是项目和能力，创始人看到的是成本、风险、订单和下一步。', rail:['Project API','Auth / SMS / OSS','AI Relay / Billing'] },
  { k:'04', eyebrow:'USER JOURNEY', title:'从一个试点项目开始，跑通真实客户闭环', sub:'先筛选线索，再开通账号，最后通过试点验证生产链路，而不是直接开放匿名自助注册。', rail:['Apply','Invite','Paid Pilot'] },
  { k:'05', eyebrow:'BUILT STATUS', title:'核心商用能力已经不是 PPT，已经在线', sub:'当前线上版本已接入 OSS、SMTP、腾讯云短信、TokenAI 中转、支付宝付款链接、后台线索池和生产部署。', rail:['线上 API','受保护控制台','公开申请页'] },
  { k:'06', eyebrow:'POSITIONING', title:'不是复制 Supabase，而是服务国内 AI 交付现场', sub:'对个人开发者，免费后端足够好；对国内交付团队，Basevora 的价值在可控上线、运营边界和交付文档。', rail:['私有化优先','国内通道','交付 SOP'] },
  { k:'07', eyebrow:'COMMERCIAL LOOP', title:'获客、筛选、付款、交付，形成闭环', sub:'公开页面吸引意向，线索池管理机会，付款链接完成试点启动，控制台承接交付过程。', rail:['Lead Pool','Payment Link','Launch Handoff'] },
  { k:'08', eyebrow:'FIRST 30 DAYS', title:'30 天试点验证的不是口号，是客户能不能上线', sub:'第一周接入项目，第二周跑通认证和文件，第三周加入 AI 中转和支付，第四周交付复盘和续费建议。', rail:['Week 1','Week 2-3','Week 4'] },
  { k:'09', eyebrow:'EXPANSION', title:'公开开放要慢，产品能力要快', sub:'先用付费试点获得真实场景，再开放更多自助注册、GEO 内容、模板市场和国内云部署选项。', rail:['Controlled pilots','Self-serve later','GEO growth'] },
  { k:'10', eyebrow:'ASK', title:'现在最该卖的，是可交付的首批付费试点', sub:'面向正在做 AI 应用、小程序、内部工具和客户私有化项目的团队，用 30 天证明 Basevora 能把 Demo 推到生产。', rail:['少量名额','人工接入','真实上线'] }
];
function text(slide, ctx, s, x,y,w,h, opt={}) { return ctx.addText(slide,{text:s,x,y,w,h,fontSize:opt.size||24,color:opt.color||C.text,bold:opt.bold||false,typeface:opt.face||ctx.fonts.body,align:opt.align||'left',valign:opt.valign||'top',insets:opt.insets||{left:0,right:0,top:0,bottom:0},fill:opt.fill||'#00000000',line:opt.line||ctx.line()}); }
function box(slide, ctx, x,y,w,h, fill=C.paper, line=C.line) { return ctx.addShape(slide,{x,y,w,h,fill,line:ctx.line(line,1)}); }
function base(slide, ctx, d, dark=false) {
  ctx.addShape(slide,{x:0,y:0,w:ctx.W,h:ctx.H,fill:dark?C.ink:C.paper,line:ctx.line()});
  ctx.addShape(slide,{x:0,y:0,w:ctx.W,h:8,fill:C.green,line:ctx.line()});
  text(slide,ctx,'Basevora',52,34,160,28,{size:18,bold:true,color:dark?C.white:C.ink});
  text(slide,ctx,d.eyebrow,52,74,420,22,{size:13,bold:true,color:dark?C.green:C.jade});
  text(slide,ctx,String(d.k).padStart(2,'0'),1170,34,60,28,{size:18,bold:true,color:dark?C.green:C.jade,align:'right'});
}
function titleBlock(slide,ctx,d,dark=false){ text(slide,ctx,d.title,52,118,690,150,{size:48,bold:true,color:dark?C.white:C.ink,face:ctx.fonts.title}); text(slide,ctx,d.sub,56,292,620,86,{size:21,color:dark?'#cfe2df':C.muted}); }
function rail(slide,ctx,d,dark=false){ const x=875; d.rail.forEach((r,i)=>{ const y=132+i*106; ctx.addShape(slide,{x,y,w:288,h:74,fill:dark?'#0b3031':'#eaf4f1',line:ctx.line(dark?'#285b57':'#bad0cc',1)}); text(slide,ctx,r,x+20,y+19,230,28,{size:22,bold:true,color:dark?C.white:C.ink}); }); }
function slide01(presentation,ctx){ const d=slides[0], slide=presentation.slides.add(); base(slide,ctx,d,true); titleBlock(slide,ctx,d,true); rail(slide,ctx,d,true); text(slide,ctx,'Production pilot online · basevora.tokenaicloud.com',56,610,520,26,{size:18,color:C.green,bold:true}); ctx.addShape(slide,{x:770,y:500,w:380,h:4,fill:C.green,line:ctx.line()}); return slide; }
function slide02(presentation,ctx){ const d=slides[1], slide=presentation.slides.add(); base(slide,ctx,d); titleBlock(slide,ctx,d); ['Demo 可以跑','客户要上线','国内要合规可控'].forEach((v,i)=>{const x=90+i*360; box(slide,ctx,x,440,260,96,'#f8fffb','#b6ccc8'); text(slide,ctx,v,x+20,462,210,28,{size:25,bold:true}); text(slide,ctx,['模型响应不等于业务系统','短信、文件、支付都要落地','域名、备案、成本要能解释'][i],x+20,502,210,34,{size:15,color:C.muted});}); return slide; }
function slide03(presentation,ctx){ const d=slides[2], slide=presentation.slides.add(); base(slide,ctx,d,true); titleBlock(slide,ctx,d,true); const lanes=['开发接入','生产能力','交付运营']; lanes.forEach((l,i)=>{ const y=420+i*64; text(slide,ctx,l,80,y+16,110,24,{size:17,bold:true,color:C.green}); ctx.addShape(slide,{x:210,y,w:810,h:42,fill:i===1?'#103f39':'#0b2e31',line:ctx.line('#37645f',1)}); text(slide,ctx,[['Project API','API Keys','SDK'],['Database','Auth SMS','OSS','AI Relay'],['Lead Pool','Payment','Handover']][i].join('   →   '),232,y+11,760,22,{size:18,color:C.white});}); return slide; }
function slide04(presentation,ctx){ const d=slides[3], slide=presentation.slides.add(); base(slide,ctx,d); titleBlock(slide,ctx,d); const steps=['公开申请','线索筛选','邀请开户','生成付款','30 天试点','上线复盘']; steps.forEach((s,i)=>{ const x=70+i*190; ctx.addShape(slide,{x,y:452,w:132,h:70,fill:i<2?'#e5f5ee':i<4?'#eef2f4':'#f7f0df',line:ctx.line('#a9c3bd',1)}); text(slide,ctx,s,x+14,475,104,22,{size:19,bold:true}); if(i<5) text(slide,ctx,'→',x+148,470,30,24,{size:28,color:C.jade,bold:true});}); return slide; }
function slide05(presentation,ctx){ const d=slides[4], slide=presentation.slides.add(); base(slide,ctx,d,true); titleBlock(slide,ctx,d,true); const items=['OSS 存储','SMTP 邮件','腾讯云短信','TokenAI 中转','支付宝链接','试点线索池']; items.forEach((s,i)=>{ const x=760+(i%2)*210, y=140+Math.floor(i/2)*116; box(slide,ctx,x,y,170,76,i%2?'#0c3734':'#113f36','#356b62'); text(slide,ctx,s,x+18,y+24,134,24,{size:19,bold:true,color:C.white});}); return slide; }
function slide06(presentation,ctx){ const d=slides[5], slide=presentation.slides.add(); base(slide,ctx,d); titleBlock(slide,ctx,d); const rows=[['个人开发者','免费/海外优先','快速做 Demo'],['国内交付团队','私有化/国内云/短信支付','真实客户上线'],['Basevora','受控试点 + 交付总控台','把上线风险讲清楚']]; rows.forEach((r,i)=>{ const y=410+i*62; text(slide,ctx,r[0],100,y,160,26,{size:20,bold:true,color:i===2?C.jade:C.ink}); text(slide,ctx,r[1],300,y,260,26,{size:18,color:C.muted}); text(slide,ctx,r[2],640,y,430,26,{size:18,color:C.text,bold:i===2});}); return slide; }
function slide07(presentation,ctx){ const d=slides[6], slide=presentation.slides.add(); base(slide,ctx,d,true); titleBlock(slide,ctx,d,true); ['GEO 内容','申请表','线索池','付款链接','交付控制台'].forEach((s,i)=>{ const x=90+i*220; ctx.addShape(slide,{x,y:454,w:158,h:78,fill:i===2?C.green:'#0b3031',line:ctx.line('#49736b',1)}); text(slide,ctx,s,x+18,479,120,26,{size:20,bold:true,color:i===2?C.ink:C.white});}); return slide; }
function slide08(presentation,ctx){ const d=slides[7], slide=presentation.slides.add(); base(slide,ctx,d); titleBlock(slide,ctx,d); [['1','项目 API / 表结构'],['2','认证短信 / 文件'],['3','AI 中转 / 支付'],['4','验收 / 续费建议']].forEach((r,i)=>{ const x=110+i*260; ctx.addShape(slide,{x,y:430,w:190,h:110,fill:'#f8fffb',line:ctx.line('#b9cec9',1)}); text(slide,ctx,'Week '+r[0],x+20,448,80,22,{size:16,color:C.jade,bold:true}); text(slide,ctx,r[1],x+20,484,142,36,{size:20,bold:true});}); return slide; }
function slide09(presentation,ctx){ const d=slides[8], slide=presentation.slides.add(); base(slide,ctx,d,true); titleBlock(slide,ctx,d,true); const y=455; ctx.addShape(slide,{x:100,y,w:900,h:2,fill:C.green,line:ctx.line()}); ['现在','下一阶段','公开增长'].forEach((s,i)=>{ const x=120+i*360; ctx.addShape(slide,{x,y:y-16,w:34,h:34,geometry:'ellipse',fill:C.green,line:ctx.line()}); text(slide,ctx,s,x-22,y+36,120,24,{size:19,bold:true,color:C.white}); text(slide,ctx,['付费试点验证真实场景','更多模板和国内云部署选项','GEO 内容 + 受控自助注册'][i],x-22,y+68,210,40,{size:16,color:'#cfe2df'});}); return slide; }
function slide10(presentation,ctx){ const d=slides[9], slide=presentation.slides.add(); base(slide,ctx,d,true); titleBlock(slide,ctx,d,true); rail(slide,ctx,d,true); text(slide,ctx,'下一步：把 3 个真实项目推进到可验收试点，用客户结果验证产品方向。',56,560,700,52,{size:25,bold:true,color:C.green}); return slide; }
const fns=[slide01,slide02,slide03,slide04,slide05,slide06,slide07,slide08,slide09,slide10];
export async function buildSlide(n,presentation,ctx){ return fns[n-1](presentation,ctx); }

