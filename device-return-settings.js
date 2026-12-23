window.DeviceReturnSettings = (() => {
    const key = 'patrol-device-return-settings';
    function read() {
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            if (Number.isFinite(saved?.low) && Number.isFinite(saved.chargeStop)) return saved;
        } catch {}
        return { low: 20, chargeStop: 80 };
    }
    function save(settings) {
        localStorage.setItem(key, JSON.stringify(settings));
    }
    return { key, read, save };
})();
