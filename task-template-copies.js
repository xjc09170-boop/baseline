(() => {
    const project = decodeURIComponent(location.pathname).includes('/卧龙工厂巡检平台项目/') ? 'wolong' : 'baseline';
    const storageKey = 'patrol-task-template-copies:' + project;
    const examples = {
        'TPL-001': {name:'配电房日常巡检模板', device:'robot_01', map:'m1', repeat:'daily', times:['10:00','14:00','20:00'], labels:['配电室入口','配电柜巡检点','配电室出口']},
        'TPL-002': {name:'B区消防通道异物检测', device:'robot_02', map:'m3', repeat:'weekly', days:[1,3], times:['09:00'], labels:['B区入口','消防通道','安全出口']},
        'TPL-003': {name:'外围隔离带破损巡检', device:'robot_01', map:'m2', repeat:'monthly', days:[15], times:['15:30'], labels:['外围入口','东侧隔离带','西侧隔离带']},
        'TPL-004': {name:'一号厂房临时测温配置', device:'robot_02', map:'m3', repeat:'none', date:'2026-06-20', time:'18:00', labels:['一号厂房入口','测温点','厂房出口']}
    };

    function list() {
        try {
            return JSON.parse(localStorage.getItem(storageKey) || '[]');
        } catch {
            return [];
        }
    }

    function read(id) {
        const saved = list().find(template => template.id === id);
        if (saved) return saved;
        if (!Object.hasOwn(examples, id)) return null;
        const {labels, ...example} = examples[id];
        const route = [[350,240],[670,350],[1060,280]];
        const points = labels.map((name, index) => {
            const [x,y] = route[index];
            return index === 1
                ? {name, x, y, angle:0, type:'observation', prePathActions:[], observations:[{pan:0,tilt:0,zoom:1,action:'snap',duration:null}]}
                : {name, x, y, angle:0, type:'patrol', actions:[], prePathActions:[]};
        });
        return {...example, mode:'scheduled', points, prePathAlgorithms:points.map(() => [])};
    }

    function save(template, existingId) {
        const copies = list();
        const id = existingId || crypto.randomUUID();
        const next = [{...template, id}, ...copies.filter(copy => copy.id !== id)];
        localStorage.setItem(storageKey, JSON.stringify(next));
        return id;
    }

    function remove(id) {
        localStorage.setItem(storageKey, JSON.stringify(list().filter(copy => copy.id !== id)));
    }

    window.TaskTemplateCopies = {list, read, save, remove};
})();
