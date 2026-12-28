/* 用户逐模块确认版（2026-10-28）：仅本地原型；所有权限可选，无强制开通。 */
(function () {
  const modules = [
  {
    "id": "dash",
    "name": "驾驶舱",
    "page": "运行概览 / 设备状态 / 统计数据",
    "actions": [
      {
        "id": "dash_view",
        "name": "查看驾驶舱",
        "desc": "查看本人管辖范围内的运行概览、设备状态和统计数据；遥控及建图入口分别校验对应操作权限。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看运行概览、设备状态与统计数据"
      }
    ]
  },
  {
    "id": "device",
    "name": "设备管理",
    "page": "设备列表 / 设备详情 / 设备类型图片 / 遥控",
    "actions": [
      {
        "id": "dev_view",
        "name": "查看设备",
        "desc": "查看设备列表、在线状态、设备详情、外设及算法信息；外设和算法只读。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看设备信息，外设与算法只读"
      },
      {
        "id": "dev_edit",
        "name": "修改设备名称",
        "desc": "仅修改设备名称，不包含外设或算法配置。",
        "dependencies": [
          "dev_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "仅修改设备名称"
      },
      {
        "id": "dev_type_image",
        "name": "配置设备类型图片",
        "desc": "上传或更换设备类型展示图片，同类型设备统一生效。",
        "dependencies": [
          "dev_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "更换同类型设备的展示图片"
      },
      {
        "id": "dev_ctrl",
        "name": "遥控设备",
        "desc": "操作机器人、云台及可控制外设。",
        "dependencies": [
          "dev_view"
        ],
        "defaultEnabled": false,
        "shortDesc": "操作机器人、云台及可控制外设"
      },
      {
        "id": "dev_return",
        "name": "设置自主回充",
        "desc": "修改设备自主回充开关；低电量回充阈值和任务恢复执行阈值由配置中心单独授权。",
        "dependencies": [
          "dev_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "开启或关闭设备自主回充"
      }
    ]
  },
  {
    "id": "map",
    "name": "地图管理",
    "page": "地图列表 / 地图配置 / 建图任务",
    "actions": [
      {
        "id": "map_view",
        "name": "查看地图",
        "desc": "查看地图列表、预览、基础信息、建图及激活状态。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看地图列表、预览与状态"
      },
      {
        "id": "map_create",
        "name": "新建与启动建图任务",
        "desc": "新建建图任务、选择建图设备，也控制设备页的启动建图入口。",
        "dependencies": [
          "map_view",
          "dev_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "新建建图任务，启动设备建图"
      },
      {
        "id": "map_edit",
        "name": "编辑地图配置",
        "desc": "修改地图名称，配置充电桩点位。",
        "dependencies": [
          "map_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "修改名称和充电桩"
      },
      {
        "id": "map_repair",
        "name": "地图修图",
        "desc": "进入修图功能并编辑地图。",
        "dependencies": [
          "map_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "编辑与修复地图"
      },
      {
        "id": "map_upload",
        "name": "上传地图",
        "desc": "使用地图配置中的上传入口。",
        "dependencies": [
          "map_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "上传地图文件"
      },
      {
        "id": "map_download",
        "name": "下载地图",
        "desc": "下载已有地图文件。",
        "dependencies": [
          "map_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "下载地图文件"
      },
      {
        "id": "map_activate",
        "name": "激活地图",
        "desc": "将地图设为目标设备当前使用的地图。",
        "dependencies": [
          "map_view",
          "dev_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "设置设备当前使用的地图"
      },
      {
        "id": "map_delete",
        "name": "删除地图",
        "desc": "删除符合条件的地图；地图及设备状态限制仍然生效。",
        "dependencies": [
          "map_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "删除符合条件的地图"
      }
    ]
  },
  {
    "id": "template",
    "name": "任务模板",
    "page": "任务模板列表 / 模板配置 / 执行计划",
    "actions": [
      {
        "id": "template_view",
        "name": "查看任务模板",
        "desc": "查看模板列表、任务配置、绑定设备、关联地图及执行计划。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看模板配置与执行计划"
      },
      {
        "id": "template_edit",
        "name": "新建／编辑任务模板",
        "desc": "配置任务点、动作、设备、地图和执行计划；可选资源限于已授权范围。",
        "dependencies": [
          "template_view",
          "dev_view",
          "map_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "配置任务点、动作与执行计划"
      },
      {
        "id": "template_toggle",
        "name": "启用／关闭任务模板",
        "desc": "控制模板是否按执行计划运行。",
        "dependencies": [
          "template_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "开启或关闭模板执行计划"
      },
      {
        "id": "template_delete",
        "name": "删除任务模板",
        "desc": "删除已有任务模板。",
        "dependencies": [
          "template_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "删除已有任务模板"
      }
    ]
  },
  {
    "id": "task",
    "name": "任务结果",
    "page": "公网当前名称：任务管理；原型：任务结果 / 任务监控详情",
    "actions": [
      {
        "id": "task_view",
        "name": "查看任务结果列表",
        "desc": "查询任务记录、执行设备、执行时间及状态。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查询任务记录与执行状态"
      },
      {
        "id": "result_view",
        "name": "查看任务结果详情",
        "desc": "查看执行进度、任务点结果及关联记录。",
        "dependencies": [
          "task_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "查看执行进度与任务点结果"
      },
      {
        "id": "result_report",
        "name": "生成并导出报表",
        "desc": "生成任务结果报表并导出。",
        "dependencies": [
          "task_view",
          "result_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "生成并导出任务结果报表"
      },
      {
        "id": "task_control",
        "name": "控制任务",
        "desc": "统一授权暂停、继续、取消任务；具体可执行操作由任务当前状态决定。",
        "dependencies": [
          "task_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "暂停、继续或取消任务"
      }
    ]
  },
  {
    "id": "recognition",
    "name": "识别中心",
    "page": "识别告警 / 巡检识别 / 本体告警",
    "actions": [
      {
        "id": "alarm_view",
        "name": "查看识别告警",
        "desc": "查看告警列表、详情、现场抓拍及读数。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看告警、抓拍与读数"
      },
      {
        "id": "alarm_process",
        "name": "处理识别告警",
        "desc": "统一授权正报、误报标记，包含批量处理。",
        "dependencies": [
          "alarm_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "标记正报、误报，支持批量处理"
      },
      {
        "id": "alarm_download",
        "name": "下载识别告警",
        "desc": "下载告警图片及相关记录。",
        "dependencies": [
          "alarm_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "下载告警图片与记录"
      },
      {
        "id": "inspect_view",
        "name": "查看巡检识别",
        "desc": "查看识别列表、详情及识别结果。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看巡检识别记录与详情"
      },
      {
        "id": "inspect_download",
        "name": "下载巡检识别",
        "desc": "下载巡检识别图片及相关记录。",
        "dependencies": [
          "inspect_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "下载巡检识别图片与记录"
      },
      {
        "id": "body_alarm_view",
        "name": "查看本体告警",
        "desc": "查看设备本体告警列表及详情。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看设备本体告警与详情"
      }
    ]
  },
  {
    "id": "video",
    "name": "视频存储",
    "page": "录像列表 / 视频回放 / 存储策略",
    "actions": [
      {
        "id": "video_view",
        "name": "查看与回放视频",
        "desc": "查询录像列表、查看视频信息并播放录像。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查询录像信息并回放视频"
      },
      {
        "id": "video_download",
        "name": "下载视频",
        "desc": "下载录像文件。",
        "dependencies": [
          "video_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "下载录像文件"
      },
      {
        "id": "video_delete",
        "name": "删除视频",
        "desc": "删除录像文件。",
        "dependencies": [
          "video_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "删除录像文件"
      },
      {
        "id": "video_policy",
        "name": "配置存储策略",
        "desc": "设置录像保留天数等存储规则。",
        "dependencies": [
          "video_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "设置录像保留天数等规则"
      }
    ]
  },
  {
    "id": "log",
    "name": "日志管理",
    "page": "公网现有：充电日志 / 账号登录日志 / 遥控指令日志",
    "actions": [
      {
        "id": "log_charge_view",
        "name": "查看充电日志",
        "desc": "查询管辖设备的充电事件、时间及描述。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查询设备充电事件与记录"
      },
      {
        "id": "log_login_view",
        "name": "查看账号登录日志",
        "desc": "查询当前租户内账号的登录事件、IP、控制端等记录。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查询本租户账号登录记录"
      },
      {
        "id": "log_remote_view",
        "name": "查看遥控指令日志",
        "desc": "查询管辖设备的操作账号、指令事件及详情。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查询设备遥控指令与详情"
      }
    ]
  },
  {
    "id": "config",
    "name": "配置中心",
    "page": "人员名单库 / 告警级别设置 / 告警规则联动配置 / 预制音频 / 设备返航",
    "actions": [
      {
        "id": "config_person_view",
        "name": "查看人员名单库",
        "desc": "查看名单库、人员、类型及设备下发情况。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看名单、类型与下发情况"
      },
      {
        "id": "config_person_edit",
        "name": "管理人员名单库",
        "desc": "维护名单库、人员、类型及设备下发。",
        "dependencies": [
          "config_person_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "维护名单库、人员及设备下发"
      },
      {
        "id": "config_level_view",
        "name": "查看告警级别设置",
        "desc": "查看各算法对应的告警级别。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看各算法的告警级别"
      },
      {
        "id": "config_level_edit",
        "name": "管理告警级别设置",
        "desc": "修改算法告警级别。",
        "dependencies": [
          "config_level_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "修改算法告警级别"
      },
      {
        "id": "config_rule_view",
        "name": "查看告警联动规则",
        "desc": "查看联动规则、触发条件及执行动作。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看触发条件与联动动作"
      },
      {
        "id": "config_rule_edit",
        "name": "管理告警联动规则",
        "desc": "管理联动规则及生效状态。",
        "dependencies": [
          "config_rule_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "维护联动规则及生效状态"
      },
      {
        "id": "config_audio_view",
        "name": "查看预制音频",
        "desc": "查看音频列表、试听音频。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看音频列表并试听"
      },
      {
        "id": "config_audio_edit",
        "name": "管理预制音频",
        "desc": "上传、编辑、删除音频。",
        "dependencies": [
          "config_audio_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "上传、编辑或删除音频"
      },
      {
        "id": "config_return_view",
        "name": "查看设备返航配置",
        "desc": "查看低电量回充阈值及任务恢复执行阈值。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看返航与充电电量阈值"
      },
      {
        "id": "config_return_edit",
        "name": "管理设备返航配置",
        "desc": "设置低电量回充阈值、任务恢复执行阈值；与设备自主回充开关分别授权。",
        "dependencies": [
          "config_return_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "设置低电量回充阈值和任务恢复执行阈值"
      }
    ]
  },
  {
    "id": "platform",
    "name": "平台设置",
    "page": "系统版本信息 / 当前租户平台配置",
    "actions": [
      {
        "id": "plat_view",
        "name": "查看平台设置",
        "desc": "查看版本号、构建时间、当前租户平台名称及 Logo。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看版本与本租户平台信息"
      },
      {
        "id": "plat_edit",
        "name": "编辑平台配置",
        "desc": "修改并保存本租户的平台名称，仅对自己的租户生效；暂不包含不可用的 Logo 上传功能。",
        "dependencies": [
          "plat_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "修改本租户的平台名称"
      }
    ]
  },
  {
    "id": "user",
    "name": "用户管理",
    "page": "组织架构与员工 / 角色与权限",
    "actions": [
      {
        "id": "user_view",
        "name": "查看组织与员工",
        "desc": "查看当前租户部门架构、员工列表及基本信息。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看本租户的部门与员工"
      },
      {
        "id": "dept_edit",
        "name": "管理组织架构",
        "desc": "新增、编辑、删除部门。",
        "dependencies": [
          "user_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "新增、编辑或删除部门"
      },
      {
        "id": "dept_permission",
        "name": "配置部门权限",
        "desc": "配置部门的功能权限及设备管辖范围；下级不得超出上级部门与租户授权边界。",
        "dependencies": [
          "user_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "配置部门功能权限与设备范围"
      },
      {
        "id": "user_edit",
        "name": "管理员工",
        "desc": "新增、编辑、启用／停用、删除员工及分配已有角色。",
        "dependencies": [
          "user_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "管理员工信息、状态与已有角色"
      },
      {
        "id": "user_reset",
        "name": "重置员工密码",
        "desc": "重置本租户员工密码。",
        "dependencies": [
          "user_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "重置本租户员工密码"
      },
      {
        "id": "role_view",
        "name": "查看角色与权限",
        "desc": "查看角色、已配置的功能权限及设备管辖范围。",
        "dependencies": [],
        "defaultEnabled": true,
        "shortDesc": "查看角色、权限与设备范围"
      },
      {
        "id": "role_edit",
        "name": "管理角色",
        "desc": "新增、编辑、删除自定义角色基本信息，不包含角色赋权。",
        "dependencies": [
          "role_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "新增、编辑或删除角色"
      },
      {
        "id": "role_permission",
        "name": "配置角色权限",
        "desc": "配置角色的功能权限及设备管辖范围，不得超出租户授权边界。",
        "dependencies": [
          "role_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "配置角色功能权限与设备范围"
      },
      {
        "id": "user_alert_push",
        "name": "告警推送设置",
        "desc": "配置员工的告警推送算法订阅、推送方式及接收人信息。",
        "dependencies": [
          "user_view"
        ],
        "defaultEnabled": true,
        "shortDesc": "配置告警订阅、推送方式与接收人"
      }
    ]
  }
];
  const dependencies = Object.fromEntries(modules.flatMap(m => m.actions.filter(a => a.dependencies.length).map(a => [a.id, a.dependencies])));
  const allIds = modules.flatMap(m => m.actions.map(a => a.id));
  const defaultIds = modules.flatMap(m => m.actions.filter(a => a.defaultEnabled).map(a => a.id));
  const aliases = {
    dev_start: ['map_create'], task_edit: ['task_control'],
    config_view: ['config_person_view','config_level_view','config_rule_view','config_audio_view','config_return_view'],
    config_edit: ['config_person_edit','config_level_edit','config_rule_edit','config_audio_edit','config_return_edit'],
    permission_assign: ['dept_permission','role_permission']
  };
  // 仅迁移旧 ID 与补齐依赖；空数组始终保持为空，不恢复默认授权。
  function normalize(ids = []) {
    const next = new Set(ids.flatMap(id => aliases[id] || [id]));
    function include(id) { (dependencies[id] || []).forEach(dep => { if (!next.has(dep)) { next.add(dep); include(dep); } }); }
    Array.from(next).forEach(include);
    return allIds.filter(id => next.has(id));
  }
  function within(ids, allowed) {
    const result = new Set(ids.filter(id => allIds.includes(id) && allowed.includes(id)));
    let changed = true;
    while (changed) { changed = false; for (const id of result) if ((dependencies[id] || []).some(dep => !result.has(dep))) { result.delete(id); changed = true; } }
    return [...result];
  }
  const Editor = {
    props: { modules: Array, modelValue: Array, allowed: Array, showDefaults: {type: Boolean, default: false}, boundary: {type: String, default: '上级未授权'} },
    emits: ['update:modelValue'],
    data() { return { query: '', active: this.modules[0]?.id || '' }; },
    computed: {
      filtered() { const q = this.query.trim().toLowerCase(); return this.modules.map(m => ({...m, actions: m.actions.filter(a => !q || (m.name + a.name + a.desc + a.shortDesc).toLowerCase().includes(q))})).filter(m => m.actions.length); },
      current() { return this.filtered.find(m => m.id === this.active) || this.filtered[0]; },
      count() { return this.modelValue.length; }
    },
    methods: {
      blocked(id) { return this.allowed && (!this.allowed.includes(id) || (dependencies[id] || []).some(dep => !this.allowed.includes(dep))); },
      selected(m) { return m.actions.filter(a => this.modelValue.includes(a.id)).length; },
      selectable(m) { return m.actions.filter(a => !this.blocked(a.id)); },
      all(m) { const list = this.selectable(m); return list.length > 0 && list.every(a => this.modelValue.includes(a.id)); },
      partial(m) { return !this.all(m) && this.selectable(m).some(a => this.modelValue.includes(a.id)); },
      change(id, checked, source = this.modelValue) {
        if (this.blocked(id)) return source;
        const next = new Set(source);
        function add(key) { next.add(key); (dependencies[key] || []).forEach(dep => {if (!next.has(dep)) add(dep);}); }
        function remove(key) { next.delete(key); Object.entries(dependencies).forEach(([child, deps]) => {if (next.has(child) && deps.includes(key)) remove(child);}); }
        checked ? add(id) : remove(id);
        return within(normalize([...next]), this.allowed || allIds);
      },
      restoreDefaults() { this.$emit('update:modelValue', within(defaultIds, this.allowed || allIds)); },
      clearAll() { this.$emit('update:modelValue', []); },
      toggle(id, checked) { this.$emit('update:modelValue', this.change(id, checked)); },
      toggleModule(m, checked) { let next = this.modelValue; this.selectable(m).forEach(a => { next = this.change(a.id, checked, next); }); this.$emit('update:modelValue', next); }
    },
    template: `
      <section class="permission-editor" aria-label="功能权限配置">
        <div class="permission-rule"><i class="fa-solid fa-code-branch" aria-hidden="true"></i><div><strong>权限自动关联</strong><p>勾选操作会自动勾选所需的查看权限；取消查看权限时，相关操作也会取消。</p></div></div>
        <div class="permission-toolbar">
          <label class="permission-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input v-model="query" aria-label="搜索模块或权限" placeholder="搜索模块或权限"><button v-if="query" type="button" @click="query = ''" aria-label="清空权限搜索">×</button></label>
          <span>已选 <b>{{count}}</b> / {{modules.reduce((n,m)=>n+m.actions.length,0)}}</span>
          <div v-if="showDefaults" class="permission-toolbar-actions"><button type="button" @click="restoreDefaults">恢复默认</button><button type="button" @click="clearAll">清空</button></div>
        </div>
        <div class="permission-workspace">
          <nav class="permission-module-nav" aria-label="权限模块"><button v-for="m in filtered" :key="m.id" type="button" :class="{active:current && current.id===m.id}" :aria-current="current && current.id===m.id ? 'page' : undefined" @click="active=m.id"><span>{{m.name}}</span><small>{{selected(m)}}/{{m.actions.length}}</small></button></nav>
          <div class="permission-module-panel" :key="current ? current.id : 'empty'">
          <section v-for="m in current ? [current] : []" :key="m.id" class="permission-module" :aria-label="m.name">
            <header class="permission-module-heading"><h4><i class="fa-solid fa-cube" aria-hidden="true"></i>{{m.name}}</h4><label><input type="checkbox" :checked="all(m)" :indeterminate="partial(m)" :disabled="!selectable(m).length" @change="toggleModule(m,$event.target.checked)"><span>全选</span></label></header>
            <div class="permission-action-grid">
              <label v-for="a in m.actions" :key="a.id" class="permission-action" :class="{selected:modelValue.includes(a.id),disabled:blocked(a.id)}" :title="a.desc">
                <input type="checkbox" :checked="modelValue.includes(a.id)" :disabled="blocked(a.id)" @change="toggle(a.id,$event.target.checked)">
                <span><strong>{{a.name}}</strong><small>{{a.shortDesc}}</small><em v-if="blocked(a.id)">{{boundary}}</em></span>
              </label>
            </div>
          </section>
          <div v-if="!filtered.length" class="permission-empty">没有找到相关权限</div>
          </div>
        </div>
      </section>`
  };
  window.UserPermissionCatalog = {modules, dependencies, allIds, defaultIds, normalize, within, Editor};
})();
