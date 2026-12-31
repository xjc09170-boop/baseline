(() => {
  const panel = document.getElementById('mapFloatingPanel');
  const svg = document.getElementById('siteMapCanvas');
  const walkable = document.getElementById('siteMapWalkable');
  const robot = document.getElementById('siteMapRobot');
  const target = document.getElementById('siteMapTarget');
  const localization = document.getElementById('siteMapLocalization');
  const hint = document.getElementById('siteMapHint');
  const navigate = document.getElementById('siteMapNavigate');
  const relocate = document.getElementById('siteMapRelocate');
  const stopNavigation = document.getElementById('siteMapStopNavigation');
  const cancelButton = document.getElementById('siteMapCancel');
  const confirm = document.getElementById('siteMapConfirm');
  const navigationStatus = document.getElementById('teleopNavigationStatus');
  const navigationText = document.getElementById('teleopNavigationText') || navigationStatus;
  const navigationDivider = document.getElementById('teleopNavigationDivider');
  const motionControls = document.querySelectorAll('#directionWasd .direction-key');
  const device = document.getElementById('currentDeviceName').textContent.trim();
  const records = window.SinglePointNavigationRecords;

  const initialView = {x: 0, y: 0, width: 640, height: 360};
  let view = {...initialView};
  let located = new URLSearchParams(location.search).get('localization') !== 'failed';
  let robotPose = {x: 280, y: 222, angle: -90};
  let navigationTarget = null;
  let mode = null;
  let phase = 'idle';
  let candidate = null;
  let gesture = null;
  let feedback = '';
  let activeNavigation = records.list().find(record => record.device === device && record.status === '进行中');
  let statusTimer;
  let arrivalTimer;

  function showNavigationStatus(message, outcome = 'running') {
    clearTimeout(statusTimer);
    for (const control of motionControls) control.disabled = Boolean(activeNavigation);
    window.chargingDemo?.render();
    navigationStatus.dataset.outcome = outcome;
    navigationStatus.hidden = false;
    if (outcome === 'running') {
      const connected = state.deviceConnected;
      navigationStatus.dataset.offline = String(!connected);
      if (connected) {
        navigationText.textContent = message;
      } else {
        navigationText.innerHTML = `${message}<span class="teleop-nav-offline-tag"> · 连接中断</span>`;
      }
      if (navigationDivider) navigationDivider.hidden = false;
      if (stopNavigation) {
        stopNavigation.hidden = false;
        stopNavigation.disabled = !connected;
        if (connected) stopNavigation.removeAttribute('title');
        else stopNavigation.title = '设备连接中断，暂不可取消';
      }
    } else {
      navigationStatus.dataset.offline = 'false';
      navigationText.textContent = message;
      if (navigationDivider) navigationDivider.hidden = true;
      if (stopNavigation) stopNavigation.hidden = true;
      statusTimer = setTimeout(() => {
        navigationStatus.hidden = true;
        navigationText.textContent = '';
      }, 4000);
    }
  }

  function drawMarker(marker, pose) {
    marker.toggleAttribute('hidden', !pose);
    if (pose) marker.setAttribute('transform', `translate(${pose.x} ${pose.y}) rotate(${pose.angle})`);
  }

  function render() {
    const connected = state.deviceConnected;
    localization.textContent = connected ? (located ? '● 定位正常' : '● 定位失败') : '● 设备未连接';
    localization.dataset.unavailable = String(!connected || !located);
    navigate.hidden = !located || phase !== 'idle' || Boolean(activeNavigation);
    if (navigationDivider) navigationDivider.hidden = !activeNavigation;
    if (stopNavigation) {
      stopNavigation.hidden = !activeNavigation;
      stopNavigation.disabled = !connected;
      if (connected) stopNavigation.removeAttribute('title');
      else stopNavigation.title = '设备连接中断，暂不可取消';
    }
    relocate.hidden = located || phase !== 'idle';
    navigate.disabled = relocate.disabled = !connected;
    cancelButton.hidden = phase === 'idle';
    confirm.hidden = phase !== 'review';
    confirm.disabled = !connected;
    confirm.textContent = mode === 'relocate' ? '确认重定位' : '确认导航';
    svg.dataset.picking = String(phase === 'point' || phase === 'heading');

    const instructions = {
      idle: located ? '点击地图打点 · 拖动平移 · 滚轮缩放' : '请在地图上标记设备实际位置和朝向',
      point: mode === 'relocate' ? '点击地图，标记设备当前位置' : '点击地图，选择导航目标点',
      heading: '移动鼠标调整朝向，再点击锁定',
      review: mode === 'relocate' ? '核对设备的位置和朝向' : '核对目标位置和到达朝向'
    };
    hint.textContent = !connected
      ? (activeNavigation ? '设备连接中断，单点导航不受影响（暂不可取消）' : '设备连接后可操作地图')
      : (activeNavigation && phase === 'idle' ? '单点导航中，可在顶部点击「取消导航」' : (feedback || instructions[phase]));
    drawMarker(robot, connected && located ? robotPose : null);
    drawMarker(target, candidate || (connected ? activeNavigation?.point || navigationTarget : null));
  }

  function cancel() {
    mode = null;
    phase = 'idle';
    candidate = null;
    gesture = null;
    feedback = '';
    render();
  }

  function start(nextMode) {
    if (window.chargingDemo?.blocksNavigation()) return showToast('当前演示场景不可发起导航，请先切换至设备待机');
    if (!state.deviceConnected || activeNavigation || (nextMode === 'navigate') !== located) return;
    mode = nextMode;
    phase = 'point';
    feedback = '';
    render();
    svg.focus();
  }

  function setHeading(point) {
    const dx = point.x - candidate.x;
    const dy = point.y - candidate.y;
    if (Math.hypot(dx, dy) < 2) return false;
    candidate.angle = Math.atan2(dy, dx) * 180 / Math.PI;
    return true;
  }

  function pick(point) {
    if (!state.deviceConnected) return;
    feedback = '';
    if (phase === 'point') {
      if (!walkable.isPointInFill(point)) {
        feedback = '请在地图浅色区域内选择点位';
      } else {
        candidate = {x: point.x, y: point.y, angle: robotPose.angle};
        phase = 'heading';
      }
    } else if (phase === 'heading') {
      if (setHeading(point)) phase = 'review';
      else feedback = '请将鼠标移离点位后点击，以确定朝向';
    }
    render();
    if (phase === 'review') confirm.focus();
  }

  function pointAt(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }

  function showView() {
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`);
  }

  function zoom(factor, center = {x: view.x + view.width / 2, y: view.y + view.height / 2}) {
    const width = Math.max(160, Math.min(960, view.width * factor));
    const ratio = width / view.width;
    view = {
      x: center.x + (view.x - center.x) * ratio,
      y: center.y + (view.y - center.y) * ratio,
      width,
      height: view.height * ratio
    };
    showView();
  }

  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    gesture = {id: event.pointerId, x: event.clientX, y: event.clientY, startView: {...view}, moved: false};
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove', event => {
    if (gesture?.id === event.pointerId) {
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (phase !== 'heading' && (gesture.moved || Math.hypot(dx, dy) > 4)) {
        gesture.moved = true;
        const scale = svg.getScreenCTM().a;
        view.x = gesture.startView.x - dx / scale;
        view.y = gesture.startView.y - dy / scale;
        showView();
        return;
      }
    }
    if (phase === 'heading' && setHeading(pointAt(event))) {
      feedback = '';
      render();
    }
  });
  svg.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    const {moved} = gesture;
    gesture = null;
    if (moved) return;
    if (phase === 'idle' && located) start('navigate');
    if (phase === 'point' || phase === 'heading') pick(pointAt(event));
  });
  svg.addEventListener('lostpointercapture', () => { gesture = null; });
  svg.addEventListener('wheel', event => {
    event.preventDefault();
    zoom(event.deltaY < 0 ? 0.83 : 1.2, pointAt(event));
  }, {passive: false});
  panel.querySelector('[data-map-zoom="in"]').onclick = () => zoom(0.83);
  panel.querySelector('[data-map-zoom="out"]').onclick = () => zoom(1.2);
  panel.querySelector('[data-map-zoom="reset"]').onclick = () => {
    view = {...initialView};
    showView();
  };

  navigate.onclick = () => start('navigate');
  relocate.onclick = () => start('relocate');
  stopNavigation.onclick = () => {
    if (!state.deviceConnected || !activeNavigation) return;
    finishNavigation('已取消', '操作人取消导航');
  };
  cancelButton.onclick = cancel;
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && phase !== 'idle') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  });
  confirm.onclick = () => {
    if (window.chargingDemo?.blocksNavigation()) return cancel();
    if (phase !== 'review' || !candidate || !state.deviceConnected) return;
    // Prototype feedback. The production page sends the pose and waits for device status.
    const relocating = mode === 'relocate';
    if (relocating) {
      robotPose = candidate;
      located = true;
      window.chargingDemo?.relocated();
    } else {
      try {
        activeNavigation = records.start({
          device, mapName: '示例地图', operator: '系统管理员', point: candidate
        });
        navigationTarget = null;
        showNavigationStatus('单点导航中');
        waitForArrival(activeNavigation);
      } catch (error) {
        feedback = '无法保存导航记录，请重试';
        render();
        return;
      }
    }
    cancel();
    feedback = relocating ? '模拟重定位成功' : '模拟导航执行中';
    render();
  };

  function finishNavigation(status, reason) {
    if (!activeNavigation) return;
    clearTimeout(arrivalTimer);
    const result = records.finish(activeNavigation.rId, status, reason);
    activeNavigation = null;
    if (result?.status === '已完成') {
      robotPose = navigationTarget = result.point;
      feedback = '单点导航已到达目标点';
      showNavigationStatus('单点导航已到达', 'completed');
    } else {
      navigationTarget = null;
      feedback = reason;
      if (result?.status === '已取消') showNavigationStatus('单点导航已取消', 'cancelled');
      else showNavigationStatus('单点导航中止' + (reason ? ' · ' + reason : ''), 'failed');
    }
    render();
  }

  function waitForArrival(record) {
    clearTimeout(arrivalTimer);
    arrivalTimer = setTimeout(() => {
      if (activeNavigation?.rId === record.rId && state.deviceConnected) {
        finishNavigation('已完成');
      }
    }, Math.max(0, record.arrivalAt - Date.now()) + 10);
  }

  function connectionChanged() {
    cancel();
    if (!activeNavigation) return;
    if (!state.deviceConnected) {
      // 设备断连不影响已下发给机器人本体的单点导航，仅禁用取消按钮
      clearTimeout(arrivalTimer);
      showNavigationStatus('单点导航中', 'running');
      render();
    } else if (Date.now() >= activeNavigation.arrivalAt) {
      finishNavigation('已完成');
    } else {
      showNavigationStatus('单点导航中', 'running');
      waitForArrival(activeNavigation);
      render();
    }
  }

  window.teleopSiteMap = {isLocated:()=>located, setLocated(value){located=value;cancel();}, render, cancel, connectionChanged, isNavigating: () => Boolean(activeNavigation)};
  if (activeNavigation) {
    showNavigationStatus('单点导航中', 'running');
    if (state.deviceConnected) {
      waitForArrival(activeNavigation);
    }
  }
  render();
})();
