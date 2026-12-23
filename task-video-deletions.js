(() => {
    const key = 'patrol-task-video-deletions:v1';
    const readIds = () => JSON.parse(localStorage.getItem(key) || '[]');

    function remove(ids) {
        const deletedIds = new Set(readIds());
        ids.forEach(id => deletedIds.add(id));
        localStorage.setItem(key, JSON.stringify([...deletedIds]));
    }

    window.TaskVideoDeletions = {
        key,
        remove,
        has: id => Boolean(id) && readIds().includes(id)
    };
})();
