(function () {
  'use strict';

  // Standard Gamepad API layout. Canonical controls stay independent of user key remaps.
  const keys = [[0,'Space'],[1,'KeyE'],[2,'KeyR'],[4,'KeyC'],[5,'KeyG'],[10,'ShiftLeft'],[11,'KeyV'],[12,'KeyF']];
  const labels = Object.freeze({
    moveForward:'G ↑', moveBack:'G ↓', moveLeft:'G ←', moveRight:'G →',
    sprint:'L3', jump:'A', reload:'X', grenade:'RB', ability:'LB', melee:'R3',
    interact:'B', nextWave:'↑', fire:'RT', aim:'LT'
  });
  const held = (bits, index) => !!(bits & (1 << index));
  const usable = pad => pad?.connected && pad.mapping === 'standard' && pad.axes.length >= 4 && pad.buttons.length >= 16;
  const visible = node => node && !node.classList.contains('hidden');

  // Radial dead zone preserves diagonals. The right stick has a finer centre for aiming.
  function sampleStick(out, axes, start) {
    const x = axes[start], y = axes[start+1], length = Math.hypot(x,y);
    let scale = 0;
    if (length > .18) {
      const travel = (Math.min(1,length)-.18)/.82;
      scale = travel * (start === 2 ? .26+.74*travel : 1) / length;
    }
    out.x = x*scale;
    out.y = y*scale;
  }

  class GamepadControls {
    constructor(game) {
      this.game = game;
      this.input = game.input;
      this.labels = labels;
      this.active = false;
      this.left = {};
      this.look = {};
      this.index = null;
      this.forward = this.right = 0;
      this.direction = this.previous = this.blocked = 0;
      this.armed = false;
      this.focused = document.hasFocus();
      window.addEventListener('focus', () => { this.focused = true; });
      window.addEventListener('blur', () => {
        this.focused = false;
        this._release();
      });
      window.addEventListener('gamepaddisconnected', event => {
        if (event.gamepad.index === this.index) this._disconnect();
      });
      // Return the shared virtual controls before the touch target receives its pointer.
      window.addEventListener('pointerdown', event => {
        if (!this.active) return;
        this._release();
        if (event.pointerType === 'mouse' && this.game.state === 'playing' &&
            !this.input.pointerLocked && !this.input.lockRequestPending) this.input.requestLock();
      }, true);
      window.addEventListener('keydown', event => {
        if (!this.active || event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
        this._release();
        if (event.code !== 'Escape' && this.game.state === 'playing' && !this.input.pointerLocked) this.input.requestLock();
      }, true);
    }

    _mode(active) {
      this.active = active;
      document.body.classList.toggle('gamepad-mode',active);
      if (active && this.input._setTouchMode(false)) return;
      document.dispatchEvent(new CustomEvent('nt-input-mode-change',{ detail:{ touchMode:this.input.touchMode } }));
    }

    _release() {
      this.armed = false;
      this.forward = this.right = this.direction = 0;
      if (!this.active) return;
      this.input.clearVirtualInputs();
      this._mode(false);
    }

    _disconnect() {
      if (this.active && this.game.state === 'playing') this.game.pause();
      this._release();
      this.index = null;
    }

    poll(dt) {
      const g = this.game;
      if (!this.focused || document.hidden || !this.input.enabled || g.graphicsUnavailable || this.denied) return;
      let pads;
      try { pads = navigator.getGamepads(); }
      catch {
        // Embedded documents may forbid the Gamepad API through Permissions Policy.
        this.denied = true;
        this._disconnect();
        return;
      }
      if (this.index === null) {
        const first = pads.find(usable);
        if (!first) return;
        this.index = first.index;
      }
      const pad = pads[this.index];
      if (!usable(pad)) return this._disconnect();
      sampleStick(this.left,pad.axes,0);
      sampleStick(this.look,pad.axes,2);
      let down = 0;
      for (let i=0; i<16; i++) {
        const button = pad.buttons[i];
        if (button.pressed || button.value > .35) down |= 1 << i;
      }
      const moving = this.left.x || this.left.y || this.look.x || this.look.y;
      const edge = down & ~this.previous;
      this.previous = down;

      // A held trigger must never start a run, confirm a purchase or fire after returning.
      if (!this.armed) {
        this.armed = !down && !moving;
        return;
      }
      if (!this.active) {
        if (!edge && !moving) return;
        if (this.input.touchMode && (this.input.virtualKeys.size || this.input.virtualMouseButtons.size)) return;
        this._mode(true);
      }
      this.forward = this.right = 0;
      if (this.state !== g.state) {
        this.state = g.state;
        this.blocked = down & ~edge;
        this.direction = 0;
      }
      this.blocked &= down;
      if (g.state !== 'playing') {
        if (edge || moving || down || this.direction) this._menu(dt,down,edge);
        return;
      }
      if (held(edge,9)) { g.pause(); return; }
      const buttons = down & ~this.blocked;
      this.forward = -this.left.y;
      this.right = this.left.x;
      const speed = 1800 * dt * (held(buttons,6) ? .47 : 1);
      this.input.addLookDelta(this.look.x*speed,this.look.y*speed*.76);
      this.input.setVirtualMouse(2,held(buttons,6));
      this.input.setVirtualMouse(0,held(buttons,7));
      for (const [index,code] of keys) this.input.setVirtualKey(code,held(buttons,index));
      if (held(edge,3) || held(edge,15)) this.input.addWheel(1);
      else if (held(edge,14)) this.input.addWheel(-1);
    }

    _menu(dt,down,edge) {
      const g = this.game, ui = g.ui;
      if (held(edge,1) || held(edge,9)) {
        if (ui.activeModal) ui.closeModal(ui.activeModal);
        else if (g.state === 'paused') g.resume();
        return;
      }
      const root = ui.activeModal || [ui.pauseScreen,ui.upgradeScreen,ui.storyChoiceScreen,
        ui.victoryScreen,ui.gameoverScreen,ui.pointerLockScreen,ui.mainMenu].find(visible);
      if (!root) return;
      if (ui.showcase?.active) {
        if(this.look.x||this.look.y)ui.showcase.rotate(this.look.x*dt*2.7,this.look.y*dt*1.6);
        if(held(edge,4)||held(edge,5))ui.showcase.action(held(edge,4)?'away':'near');
      }else if (this.look.y) {
        const pane = root.querySelector('.modal-shell,.victory-shell,.upgrade-shell') || root;
        pane.scrollTop += this.look.y * 640 * dt;
      }
      const direction = held(down,12) || this.left.y < -.55 ? -1 :
        held(down,13) || this.left.y > .55 ? 1 :
        held(down,14) || this.left.x < -.55 ? -2 :
        held(down,15) || this.left.x > .55 ? 2 : 0;
      const repeat = this.direction === direction;
      this.direction = direction;
      this.delay -= dt;
      const confirm = held(edge,0);
      if (!confirm && (!direction || (repeat && this.delay > 0))) return;
      this.delay = repeat ? .14 : .38;

      const nodes = [...root.querySelectorAll('button:enabled,select:enabled,input:enabled,summary,[href],[tabindex="0"]:not(:disabled)')]
        .filter(node => node.getClientRects().length);
      if (!nodes.length) return;
      const current = document.activeElement;
      const index = nodes.indexOf(current);
      if (index < 0) {
        const initial = nodes.find(node => node.id === 'continue-button') || nodes.find(node => node.id === 'start-button');
        (initial || nodes[0]).focus();
        return;
      }
      const horizontal = Math.abs(direction) === 2;
      const step = direction < 0 ? -1 : 1;
      // A single deliberate step per press, including persistence-backed settings.
      if (current.tagName === 'SELECT' && (horizontal || confirm)) {
        if (repeat && !confirm) return;
        const options = [...current.options].filter(item => !item.disabled);
        if (options.length < 2) return;
        const next = options.indexOf(current.selectedOptions[0]) + (confirm ? 1 : step);
        current.selectedIndex = options[(next+options.length)%options.length].index;
        current.dispatchEvent(new Event('change',{bubbles:true}));
      } else if (current.type === 'range' && horizontal) {
        const study = current.id === 'study-cycle';
        if (repeat && !study) return;
        const before = current.value;
        const ticks = study ? (repeat ? 9 : 3) : 1;
        if (step > 0) current.stepUp(ticks); else current.stepDown(ticks);
        if (current.value !== before) current.dispatchEvent(new Event('input',{bubbles:true}));
      } else if (confirm) {
        current.click();
      } else {
        const target = nodes[(index+step+nodes.length)%nodes.length];
        target.focus();
        target.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    }
  }

  function attach() {
    const game = window.nexusGame;
    if (game && typeof navigator.getGamepads === 'function') game.input.pad = new GamepadControls(game);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',attach,{once:true});
  else attach();
})();
