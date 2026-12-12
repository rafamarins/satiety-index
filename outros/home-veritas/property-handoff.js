const ids = ['flow', 'landslide', 'stormwater', 'zoning'];
const statuses = ['mapped', 'no-match', 'unknown'];

// Rebuild the payload from constants. Never pass through the report or any
// provider-supplied data, even when a service adds fields to a result.
export function propertyMessage(results) {
  const checks = ids.map(id => {
    const status = results?.[id]?.status;
    return {id, status: statuses.includes(status) ? status : 'unknown'};
  });
  return {type:'veritas:property', version:1, region:'auckland', checks};
}

export function askOpener(frame, dialog, launcher) {
  let loaded = false, pending, opener;
  function deliver() {
    if (loaded && pending && dialog.open) {
      frame.contentWindow.postMessage(pending, location.origin);
      pending = undefined;
    }
  }
  frame.addEventListener('load', () => {
    if (!frame.hasAttribute('src')) return;
    loaded = true;
    deliver();
  });
  dialog.addEventListener('close', () => {
    pending = undefined;
    frame.contentWindow?.postMessage({type:'veritas:pause'}, location.origin);
    launcher.setAttribute('aria-expanded','false');
    (opener?.isConnected ? opener : launcher).focus({preventScroll:true});
  });
  return (button, results) => {
    pending = results ? propertyMessage(results) : undefined;
    opener = button;
    opener.focus({preventScroll:true});
    if (!frame.hasAttribute('src')) frame.src = './ask/?embed=1';
    dialog.showModal();
    launcher.setAttribute('aria-expanded','true');
    deliver();
  };
}
