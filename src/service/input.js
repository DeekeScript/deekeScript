let Common = require('../dy/Common');

let Input = {
    MODE_IME: '0',
    MODE_HID: '1',

    getMode() {
        let mode = String(Storage.get('setting_input_mode') || this.MODE_IME);
        if (mode === this.MODE_HID) {
            return this.MODE_HID;
        }
        return this.MODE_IME;
    },

    isHid() {
        return this.getMode() === this.MODE_HID;
    },

    getAppLabel() {
        try {
            let app = Packages.android.app.ActivityThread.currentApplication();
            if (app) {
                let label = app.getPackageManager().getApplicationLabel(app.getApplicationInfo());
                if (label) {
                    return String(label);
                }
            }
        } catch (e) {
            Common.log('读取应用名称失败', e, e.message);
        }
        try {
            let pkg = App.currentPackageName();
            let apps = Device.getInstalledApplications() || [];
            for (let i = 0; i < apps.length; i++) {
                if (apps[i] && String(apps[i].packageName) === String(pkg) && apps[i].appName) {
                    return String(apps[i].appName);
                }
            }
        } catch (e) {
            Common.log('遍历应用名称失败', e, e.message);
        }
        return '';
    },

    getImeName() {
        try {
            let app = Packages.android.app.ActivityThread.currentApplication();
            if (app) {
                let imm = app.getSystemService(Packages.android.content.Context.INPUT_METHOD_SERVICE);
                let list = imm ? imm.getInputMethodList() : null;
                let pkg = String(App.currentPackageName() || '');
                let count = 0;
                if (list) {
                    count = (typeof list.size === 'function') ? list.size() : (list.length || 0);
                }
                if (list && pkg) {
                    for (let i = 0; i < count; i++) {
                        let info = (typeof list.get === 'function') ? list.get(i) : list[i];
                        if (!info) {
                            continue;
                        }
                        if (String(info.getPackageName()) === pkg) {
                            let label = info.loadLabel(app.getPackageManager());
                            if (label) {
                                return String(label);
                            }
                        }
                    }
                }
            }
        } catch (e) {
            Common.log('读取输入法名称失败', e, e.message);
        }
        let appName = this.getAppLabel();
        if (!appName) {
            return '输入法';
        }
        if (appName.slice(-3) === '输入法') {
            return appName;
        }
        return appName + '输入法';
    },

    failAndStop(title, msg, open) {
        Common.log(title, msg);
        let go = false;
        try {
            go = FloatDialogs.confirm(title, msg, '去设置', '关闭', function () {
                return false;
            });
        } catch (e) {
            Common.log('输入设置弹窗失败', e, e.message);
            try {
                FloatDialogs.show(title, msg);
            } catch (e2) {
            }
        }
        if (go && typeof open === 'function') {
            this.bringHostToFront();
            open();
            System.sleep(800);
        }
        System.exit();
    },

    bringHostToFront() {
        try {
            let pkg = App.currentPackageName();
            App.launch(pkg);
            Common.log('已拉起宿主', pkg);
        } catch (e) {
            Common.log('拉起宿主失败', e, e.message);
            try {
                App.backApp();
            } catch (e2) {
                Common.log('返回宿主失败', e2, e2.message);
            }
        }
        System.sleep(600);
    },

    openActivity(action) {
        let Intent = Packages.android.content.Intent;
        let intent = new Intent(action);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        App.startActivity(intent);
    },

    isImeEnabled() {
        try {
            return !!KeyBoards.isEnabled();
        } catch (e) {
            Common.log('检查输入法启用状态失败', e, e.message);
            return false;
        }
    },

    openImePicker() {
        if (!this.isImeEnabled()) {
            try {
                this.openActivity(Packages.android.provider.Settings.ACTION_INPUT_METHOD_SETTINGS);
                Common.log('已打开输入法启用页');
            } catch (e) {
                Common.log('打开输入法设置失败', e, e.message);
            }
            return;
        }
        try {
            KeyBoards.showInputMethodPicker();
            Common.log('已弹出默认输入法选择');
            System.sleep(400);
        } catch (e) {
            Common.log('打开默认输入法选择失败', e, e.message);
            try {
                this.openActivity(Packages.android.provider.Settings.ACTION_INPUT_METHOD_SETTINGS);
            } catch (e2) {
                Common.log('打开输入法设置失败', e2, e2.message);
            }
        }
    },

    openBluetoothSetting() {
        try {
            this.openActivity(Packages.android.provider.Settings.ACTION_BLUETOOTH_SETTINGS);
            Common.log('已打开蓝牙设置');
        } catch (e) {
            Common.log('打开蓝牙设置失败', e, e.message);
        }
    },

    isBluetoothOn() {
        try {
            let adapter = Packages.android.bluetooth.BluetoothAdapter.getDefaultAdapter();
            return !!(adapter && adapter.isEnabled());
        } catch (e) {
            Common.log('读取蓝牙状态失败', e, e.message);
            return false;
        }
    },

    isHidConnected() {
        try {
            if (typeof Hid.initBluetooth === 'function') {
                Hid.initBluetooth();
            }
        } catch (e) {
            Common.log('Hid.initBluetooth 失败', e, e.message);
        }
        try {
            if (typeof Hid.isConnected === 'function' && Hid.isConnected()) {
                return true;
            }
        } catch (e) {
        }
        try {
            if (typeof Hid.getConnectState === 'function' && Hid.getConnectState()) {
                return true;
            }
        } catch (e) {
        }
        try {
            if (typeof Hid.ensureConnected === 'function' && Hid.ensureConnected()) {
                return true;
            }
        } catch (e) {
            Common.log('Hid.ensureConnected 失败', e, e.message);
        }
        try {
            if (typeof Hid.connect === 'function' && Hid.connect(true, 0)) {
                return true;
            }
        } catch (e) {
            Common.log('Hid.connect 失败', e, e.message);
        }
        return false;
    },

    ensureIme() {
        let canInput = false;
        try {
            canInput = !!KeyBoards.canInput();
        } catch (e) {
            Common.log('检查输入法失败', e, e.message);
        }
        let enabled = this.isImeEnabled();
        Common.log('输入法状态', 'enabled=' + enabled, 'canInput=' + canInput);
        if (canInput) {
            return true;
        }
        let imeName = this.getImeName();
        if (!enabled) {
            this.failAndStop(
                '请启用' + imeName,
                '当前未启用' + imeName + '，任务已停止。请先启用该输入法，再设为默认后重新点击运行。',
                this.openImePicker.bind(this)
            );
            return false;
        }
        this.failAndStop(
            '请设置默认输入法',
            imeName + '已启用，但还不是默认输入法，任务已停止。请将它设为默认后，重新点击运行。',
            this.openImePicker.bind(this)
        );
        return false;
    },

    ensureHid() {
        if (!this.isBluetoothOn()) {
            this.failAndStop(
                '请开启蓝牙',
                'Hid 输入需要先开启蓝牙。请打开蓝牙并连接 Hid 设备后，重新点击运行。',
                this.openBluetoothSetting.bind(this)
            );
            return false;
        }
        if (!this.isHidConnected()) {
            this.failAndStop(
                '请连接 Hid 设备',
                '蓝牙已开启，但未连接到 Hid 设备。请连接 Hid 设备后，重新点击运行。',
                this.openBluetoothSetting.bind(this)
            );
            return false;
        }
        Common.log('Hid 已连接');
        return true;
    },

    ensureAtTaskStart() {
        if (this.isHid()) {
            return this.ensureHid();
        }
        return this.ensureIme();
    },

    clickHiddenInput() {
        let tags = UiSelector().className('android.widget.ImageView').isVisibleToUser(true).find();
        if (!tags || !tags.length) {
            Common.log('找不到私信输入栏 ImageView');
            return false;
        }
        let tag = tags[tags.length - 1];
        if (!tag) {
            return false;
        }
        let x = Device.width() * (0.3 + 0.3 * Math.random());
        let y = tag.bounds().top + tag.bounds().height() * Math.random();
        Common.log('点击隐藏输入框', x, y);
        Gesture.click(x, y);
        return true;
    },

    typeText(text) {
        text = String(text || '');
        if (!text) {
            return false;
        }
        if (this.isHid()) {
            try {
                if (typeof Hid.paste === 'function') {
                    let ok = !!Hid.paste(text);
                    Common.log('Hid.paste', ok);
                    return ok;
                }
            } catch (e) {
                Common.log('Hid.paste 失败', e, e.message);
            }
            try {
                System.setClip(text);
                System.sleep(80);
                let ok = !!Hid.key_paste();
                Common.log('Hid.key_paste', ok);
                return ok;
            } catch (e) {
                Common.log('Hid.key_paste 失败', e, e.message);
                return false;
            }
        }
        try {
            let ok = !!KeyBoards.input(text);
            Common.log('KeyBoards.input', ok);
            return ok;
        } catch (e) {
            Common.log('KeyBoards.input 失败', e, e.message);
            return false;
        }
    },
};

module.exports = Input;
