// Shared prototype execution snapshots, keyed by task ID.
const TASK_STATS_DEMO_TODAY = '2026-10-28';
const taskResultDemoOffset = Date.parse(TASK_STATS_DEMO_TODAY + 'T12:00:00Z') - Date.parse('2023-10-25T12:00:00Z');
function taskResultDemoTimestamp(value) {
  if (typeof value !== 'string' || !/^2023-10-\d{2}( |$)/.test(value)) return value;
  const date = Date.parse(value.slice(0, 10) + 'T12:00:00Z');
  return new Date(date + taskResultDemoOffset).toISOString().slice(0, 10) + value.slice(10);
}

        const mockTasks = [
            {
                id: 'T01',
                name: '一号厂区综合安全巡检',
                mapName: '一号厂区总平图',
                device: '四足机器狗-Dog01',
                schedule: '定时执行 (每日 10:00)',
                points: 24,
                lastStatus: '已完成',
                records: [
                    {
                        rId: 'R01',
                        recording: { id: 'T01:R01', url: 'https://www.w3schools.com/html/mov_bbb.mp4' },
                        start: '2023-10-24 10:00:00', end: '2023-10-24 10:25:12', duration: '25分12秒',
                        status: '已完成', totalPoints: 24, successPoints: 24, failPoints: 0,
                        nodes: [
                            {
                                pointName: '充电房 (起点)', time: '10:00:00', status: 'success', coord: {x: 10, y: 80},
                                atPoint: [
                                    {text: '任务下发，机器狗脱离充电桩并完成自检', result: 'success'}, 
                                    {text: '开启云台全景录像', type: 'info', result: 'success'}
                                ],
                                transit: [
                                    {text: '沿设定规划路线行进', result: 'success'}
                                ]
                            },
                            {
                                pointName: 'A栋大门', time: '10:05:10', status: 'success', coord: {x: 25, y: 50},
                                atPoint: [
                                    {text: '到达巡检点，控制云台对准大门', type: 'info', result: 'success'}, 
                                    {
                                        text: '调用相机拍照并上传', 
                                        type: 'success', 
                                        result: 'success',
                                        media: [
                                            { type: 'image', url: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca', capturedAt: '10:05:10' },
                                            { type: 'image', url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758', capturedAt: '10:05:12' }
                                        ]
                                    }, 
                                    {text: '视觉识别：大门状态正常', result: 'success'}
                                ],
                                transit: [{text: '继续行进，前往生产车间', result: 'success'}]
                            },
                            {
                                pointName: '生产车间', time: '10:12:33', status: 'warning', coord: {x: 40, y: 45},
                                atPoint: [
                                    {text: '到达巡检点，调用相机拍照', type: 'info', result: 'success'},
                                    {text: '边缘计算中心触发告警：未佩戴安全帽', type: 'warning', result: 'success'}, 
                                    {text: '联动外设：开启三合一爆闪', type: 'warning', result: 'success'},
                                    {text: '联动外设：执行三合一喊话："您未佩戴安全帽，请立即佩戴！"', type: 'danger', result: 'success'}
                                ],
                                transit: [
                                    {text: '解除爆闪状态', result: 'success'}, 
                                    {text: '按既定轨迹前往下一巡检点', result: 'success'}
                                ]
                            },
                            {
                                pointName: '消防通道', time: '10:18:45', status: 'warning', coord: {x: 70, y: 30},
                                atPoint: [
                                    {
                                        text: '调用相机拍照', 
                                        type: 'info', 
                                        result: 'success',
                                        media: { type: 'image', url: 'https://images.unsplash.com/photo-1610065094982-fdbb3e5cb420', title: '消防通道 异常抓拍图片' }
                                    },
                                    {text: '视觉识别：检测到通道物品占用', type: 'warning', result: 'success'},
                                    {text: '联动外设：执行三合一喊话："消防通道禁止占用，请尽快清理！"', type: 'warning', result: 'success'}
                                ],
                                transit: [{text: '离开A栋，准备结束任务', result: 'success'}]
                            },
                            {
                                pointName: 'B栋出口 (终点)', time: '10:22:10', status: 'success', coord: {x: 85, y: 30},
                                atPoint: [
                                    {text: '关闭全景录像', type: 'info', result: 'success'}, 
                                    {text: '机器狗回舱，自动开始充电', type: 'success', result: 'success'}
                                ],
                                transit: []
                            }
                        ],
                        alerts: [
                            {
                                id: 'A01', img: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&q=80&w=600&h=400', originalImg: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&q=100&w=1200&h=800',
                                algorithm: 'helmet', subType: 'helmet_missing',
                                type: '未佩戴安全帽', location: 'A栋一楼生产车间', mapName: 'A栋一楼室内平面图', grid: { x: 40, y: 45 },
                                level: '警告', time: '2023-10-24 10:12:33', status: '待处理', device: '巡检狗-A1'
                            },
                            {
                                id: 'A02', img: 'https://images.unsplash.com/photo-1610065094982-fdbb3e5cb420?auto=format&fit=crop&q=80&w=600&h=400', originalImg: 'https://images.unsplash.com/photo-1610065094982-fdbb3e5cb420?auto=format&fit=crop&q=100&w=1200&h=800',
                                type: '通道物品占用', location: 'B栋二楼消防通道', mapName: 'B栋二楼消防通道图', grid: { x: 70, y: 30 },
                                level: '提示', time: '2023-10-24 10:18:45', status: '正报', device: '巡检狗-A1'
                            }
                        ],
                        recognitions: [
                            { id: 'N01', img: 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'helmet',   subType: 'helmet_on',     type: '人员已佩戴安全帽', level: '正常', time: '2023-10-24 10:05:12', device: '巡检狗-A1' },
                            { id: 'N02', img: 'https://images.unsplash.com/photo-1551033406-611cf9a28f67?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'uniform',  subType: 'uniform_on',    type: '人员已穿反光衣',  level: '正常', time: '2023-10-24 10:06:48', device: '巡检狗-A1' },
                            { id: 'N03', img: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'door',     subType: 'door_closed',   type: '卷帘门已关闭',    level: '正常', time: '2023-10-24 10:08:30', device: '巡检狗-A1' },
                            { id: 'N04', img: 'https://images.unsplash.com/photo-1564865878688-9a244444042a?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'gauge',    subType: 'pressure_normal', type: '压力正常', reading: { value: 8.6, unit: 'MPa', thresholdMin: 5, thresholdMax: 10, history: [8.3, 8.4, 8.5, 8.5, 8.4, 8.5, 8.6] }, level: '正常', time: '2023-10-24 10:10:25', device: '巡检狗-A1' },
                            { id: 'N05', img: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'thermal',  subType: 'temp_normal',   type: '温度正常',       reading: { value: 52.3, unit: '°C', hotspot: { x: 0.57, y: 0.48, value: 52.3 }, thresholdMin: 0, thresholdMax: 70, history: [50.2, 51.0, 51.5, 51.8, 52.0, 52.2, 52.3] }, level: '正常', time: '2023-10-24 10:14:08', device: '巡检狗-A1' },
                            { id: 'N06', img: 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'face',     subType: 'face_detected', type: '识别到人员人脸',  level: '正常', time: '2023-10-24 10:15:55', device: '巡检狗-A1' },
                            { id: 'N07', algorithm: 'fire',    subType: 'no_fire',       type: '未识别到烟火', level: '正常', time: '2023-10-24 10:17:42', device: '巡检狗-A1', img: '', originalImg: '' }
                        ]
                    },
                    { rId: 'R02', start: '2023-10-23 10:00:00', end: '2023-10-23 10:24:50', duration: '24分50秒', status: '已完成', totalPoints: 24, successPoints: 24, failPoints: 0, nodes: [{ pointName: '起点', time: '10:00:00', status: 'success', coord: {x: 10, y: 80}, atPoint: [{text:'任务正常启动...', result: 'success'}], transit: [] }, { pointName: '终点', time: '10:24:50', status: 'success', coord: {x: 85, y: 30}, atPoint: [{text:'任务正常完成', result: 'success'}], transit: [] }], alerts: [], recognitions: [
                        { id: 'N101', img: 'https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'helmet',  subType: 'helmet_on',    type: '人员已佩戴安全帽', level: '正常', time: '2023-10-23 10:02:15', device: '巡检狗-A1' },
                        { id: 'N102', img: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'door',    subType: 'door_closed',  type: '卷帘门已关闭',     level: '正常', time: '2023-10-23 10:11:30', device: '巡检狗-A1' },
                        { id: 'N103', img: 'https://images.unsplash.com/photo-1564865878688-9a244444042a?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'gauge',   subType: 'pressure_normal', type: '压力正常',     reading: { value: 8.4, unit: 'MPa', thresholdMin: 5, thresholdMax: 10, history: [8.1, 8.2, 8.3, 8.3, 8.4, 8.4, 8.4] }, level: '正常', time: '2023-10-23 10:18:42', device: '巡检狗-A1' }
                    ] },
                    { rId: 'R03', start: '2023-10-22 10:00:00', end: '2023-10-22 10:25:30', duration: '25分30秒', status: '已取消', totalPoints: 24, successPoints: 0, failPoints: 0, nodes: [], alerts: [], recognitions: [] },
                    // 暂停中测试数据
                    {
                        rId: 'R05', start: '2023-10-21 11:00:00', end: '-', duration: '15分20秒',
                        status: '暂停中', totalPoints: 24, successPoints: 10, failPoints: 0,
                        nodes: [], alerts: [], recognitions: []
                    },
                    // 异常中止测试数据
                    {
                        rId: 'R04', start: '2023-10-21 10:00:00', end: '2023-10-21 10:12:45', duration: '12分45秒',
                        status: '异常中止', reason: '机器狗底盘电机温度过高，触发硬件保护机制迫停，任务被系统强制中止。', totalPoints: 24, successPoints: 5, failPoints: 19,
                        nodes: [], alerts: [], recognitions: []
                    }
                ]
            },
            {
                id: 'T02',
                name: '外围周界防范巡逻',
                mapName: '厂区外围周界电子地图',
                device: '四足机器狗-Dog03',
                schedule: '定时执行 (每 4 小时)',
                points: 12,
                lastStatus: '进行中',
                records: [
                    {
                        rId: 'R301',
                        recording: { id: 'T02:R301', url: 'https://www.w3schools.com/html/mov_bbb.mp4' },
                        start: '2023-10-24 12:00:00', end: '-', duration: '15分30秒 (持续)',
                        status: '进行中', totalPoints: 12, successPoints: 6, failPoints: 0,
                        nodes: [
                            {
                                pointName: '充电房 (起点)', time: '12:00:00', status: 'success', coord: {x: 5, y: 10},
                                atPoint: [{text: '机器狗自检通过，出舱起步并开启录像', result: 'success'}],
                                transit: [{text: '进入周界巡视步态', result: 'success'}, {text: '前往北侧围墙', result: 'success'}]
                            },
                            {
                                pointName: '北侧围墙段', time: '12:05:30', status: 'success', coord: {x: 40, y: 15},
                                atPoint: [
                                    {text: '调用相机拍照', type: 'info', result: 'success'}, 
                                    {text: '开启云台红外热成像扫描模式', result: 'success'}
                                ],
                                transit: [{text: '沿周界向东行进', result: 'success'}]
                            },
                            {
                                pointName: '东侧围墙段', time: '12:15:22', status: 'danger', coord: {x: 65, y: 30},
                                atPoint: [
                                    {text: '热成像及AI视觉检测到异常：人员徘徊预警', type: 'danger', result: 'success'},
                                    {text: '联动设备：机器狗背负式扬声器播放驱离语音', type: 'warning', result: 'success'},
                                    {
                                        text: '调用高倍相机拍照留底', 
                                        type: 'info', 
                                        result: 'success',
                                        media: { type: 'image', url: 'https://images.unsplash.com/photo-1496247749665-49cf5b1022e9', title: '周界外侧 人员徘徊抓拍' }
                                    }
                                ],
                                transit: [{text: '原地驻留追踪目标，保持录像 (当前)', result: 'success'}]
                            }
                        ],
                        alerts: [
                            {
                                id: 'A03', img: 'https://images.unsplash.com/photo-1496247749665-49cf5b1022e9?auto=format&fit=crop&q=80&w=600&h=400', originalImg: 'https://images.unsplash.com/photo-1496247749665-49cf5b1022e9?auto=format&fit=crop&q=100&w=1200&h=800',
                                type: '人员徘徊预警', location: '东侧围墙外围区域', mapName: '厂区外围周界电子地图', grid: { x: 65, y: 30 },
                                level: '紧急', time: '2023-10-24 12:15:22', status: '待处理', device: '四足机器狗-Dog03'
                            }
                        ],
                        recognitions: [
                            { id: 'N201', img: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'thermal', subType: 'temp_normal',   type: '温度正常',         reading: { value: 48.6, unit: '°C', hotspot: { x: 0.62, y: 0.54, value: 48.6 }, thresholdMin: 0, thresholdMax: 70, history: [46.5, 47.0, 47.4, 47.8, 48.2, 48.4, 48.6] }, level: '正常', time: '2023-10-24 12:05:30', device: '四足机器狗-Dog03' },
                            { id: 'N202', img: 'https://images.unsplash.com/photo-1496247749665-49cf5b1022e9?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'face',    subType: 'face_detected', type: '识别到巡检人员',     level: '正常', time: '2023-10-24 12:09:18', device: '四足机器狗-Dog03' },
                            { id: 'N203', img: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&q=80&w=600&h=400', algorithm: 'plate',   subType: 'plate_detected', type: '识别到车辆车牌',   level: '正常', time: '2023-10-24 12:11:55', device: '四足机器狗-Dog03' }
                        ]
                    }
                ]
            }
        ];

        const getStatusTag = (status) => {
            const map = { 
                '已完成': 'tag-success', 
                '进行中': 'tag-info', 
                '暂停中': 'tag-paused',
                '已取消': 'tag-gray', 
                '异常中止': 'tag-danger',
                '部分异常': 'tag-danger',
                '待执行': 'tag-gray', 
                '正报': 'tag-danger', 
                '待处理': 'tag-warning', 
                '误报': 'tag-gray' 
            };
            return `<span class="tag ${map[status] || 'tag-gray'}">${status}</span>`;
        };
        const getLevelTag = (level) => {
            const map = { '紧急': 'tag-danger', '警告': 'tag-warning', '提示': 'tag-info' };
            return `<span class="tag ${map[level] || 'tag-gray'}">${level}</span>`;
        };


// Current demo snapshot: stable point and action IDs with explicit result associations.
(function(){
  const r=mockTasks.find(t=>t.id==='T01')?.records.find(r=>r.rId==='R01');if(!r)return;
  r.nodes.forEach((n,i)=>{n.pointId='T01-R01-P'+(i+1);(n.atPoint||[]).forEach((a,j)=>{a.actionId=n.pointId+'-A'+(j+1);if(/识别|触发告警/.test(a.text||''))a.recognition=false;});});
  const configs=[{index:1,algos:['door']},{index:2,algos:['helmet','uniform','gauge','thermal','face']},{index:3,algos:['fire']}];
  const labels={door:'卷帘门识别',helmet:'安全帽识别',uniform:'反光衣识别',gauge:'仪表读数识别',thermal:'仪器温度识别',face:'人脸识别',fire:'烟火识别'};
  configs.forEach(({index,algos})=>algos.forEach(algorithm=>{
    const n=r.nodes[index],action={actionId:n.pointId+'-'+algorithm,algorithm,text:labels[algorithm],result:'success'};
    n.atPoint.push(action);
    [...r.alerts,...r.recognitions].filter(item=>item.algorithm===algorithm).forEach(item=>Object.assign(item,{recordId:r.rId,pointId:n.pointId,pointName:n.pointName,actionId:action.actionId,grid:item.grid||n.coord}));
  }));
})();

// Shared example executions for the task result and AI alarm details.
(() => {
  const executions = {
    A01: {rule:'安全帽告警联动', actions:[
      {name:'喊话',status:'success',start:'10:12:34',end:'10:12:39'},
      {name:'红蓝警示灯',status:'timeout',start:'10:12:39',end:'10:12:49',reason:'设备未在时限内返回执行结果'}
    ]},
    A02: {actions:[],reason:'未命中已启用的联动规则'},
    A03: {rule:'周界告警联动',actions:[{name:'喊话',status:'success',start:'12:15:23',end:'12:15:28'}]}
  };
  window.taskLinkageDemoAlerts = [];
  for (const task of mockTasks) {
    for (const record of task.records || []) {
      for (const alert of record.alerts || []) {
        if (!Object.hasOwn(executions, alert.id)) continue;
        alert.linkageExecution = executions[alert.id];
        window.taskLinkageDemoAlerts.push({...alert,time:taskResultDemoTimestamp(alert.time),source:'task',taskName:task.name,map:alert.mapName||task.mapName});
      }
    }
  }
})();
