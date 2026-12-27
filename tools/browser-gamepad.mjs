// Exercise the real frame loop and UI. Only the standard Gamepad API is simulated.
export async function auditGamepad(browser, url, verify) {
  const context = await browser.newContext({ viewport:{ width:960, height:540 } });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      const pad = window.testPad = {
        index:0, connected:true, mapping:'standard', axes:[0,0,0,0],
        buttons:Array.from({ length:16 }, () => ({ pressed:false }))
      };
      navigator.getGamepads = () => {
        // Une impulsion de menu occupe exactement une lecture de la manette.
        // Un aller-retour Playwright lent ne doit pas simuler un bouton maintenu.
        if (pad.pulse !== undefined) {
          pad.buttons.forEach((button,i) => button.pressed = i === pad.pulse);
          if (pad.pulse === -1) delete pad.pulse;
          else pad.pulse = -1;
        }
        return [pad];
      };
    });
    await page.goto(url, { waitUntil:'domcontentloaded' });
    await page.waitForFunction(() => window.nexusGame?.input.pad?.armed);

    // Wait for input sampling, not for a fixed number of milliseconds on SwiftShader.
    async function setButton(index = -1, axes = [0,0,0,0]) {
      await page.evaluate(({ index, axes }) => {
        window.testPad.axes = axes;
        window.testPad.buttons.forEach((button, i) => button.pressed = i === index);
      }, { index, axes });
      await page.waitForFunction(mask => window.nexusGame.input.pad.previous === mask, index < 0 ? 0 : 1 << index);
    }
    async function press(index) {
      await page.evaluate(index => {
        window.testPad.axes = [0,0,0,0];
        window.testPad.pulse = index;
      }, index);
      await page.waitForFunction(() => window.testPad.pulse === undefined &&
        window.nexusGame.input.pad.previous === 0);
    }

    await press(0); // A only focuses the initial action.
    await press(12); // Up to difficulty, then left.
    await press(14);
    await press(13);
    const menu = await page.evaluate(() => ({
      focus:document.activeElement.id, difficulty:document.querySelector('#difficulty').value
    }));
    verify('Manette simulée · navigation et difficulté', menu.focus === 'start-button' && menu.difficulty === 'containment', menu);
    await press(0);
    const sample = () => page.evaluate(() => {
      const g = window.nexusGame;
      return { state:g.state, z:g.player.position.z, yaw:g.camera.yaw, mag:g.weapons.state().mag };
    });
    const start = await sample();
    await setButton(7, [0,-1,.87,0]);
    const moved = await sample();
    verify('Manette simulée · marche, rotation et tir RT',
      moved.state === 'playing' && moved.z < start.z && moved.yaw > start.yaw && moved.mag < start.mag, { start, moved });
    await press(9);
    await page.waitForFunction(() => document.activeElement.id === 'resume-button');
    await press(13);
    await press(0);
    const journal = await page.locator('#codex-screen').isVisible();
    await press(1);
    await press(9);
    verify('Manette simulée · pause, journal et reprise', journal && (await sample()).state === 'playing');

    await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerdown', { pointerType:'touch' })));
    await page.waitForFunction(() => window.nexusGame.input.pad.armed);
    const touch = await page.locator('#touch-controls').isVisible();
    await setButton(7);
    verify('Manette simulée · relais tactile et retour', touch && !await page.locator('#touch-controls').isVisible());
    await page.evaluate(() => window.testPad.connected = false);
    await page.waitForFunction(() => window.nexusGame.state === 'paused');
    const released = await page.evaluate(() => !window.nexusGame.input.mouse(0) && !window.nexusGame.input.pad.active);
    verify('Manette simulée · déconnexion, pause et fin du tir', released && !errors.length, { errors });
  } finally {
    await context.close();
  }
}
