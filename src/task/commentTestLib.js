let Common = require('../dy/Common');
let Video = require('../dy/Video');
let Comment = require('../dy/Comment');
let CommentNew = require('../dy/CommentNew');
let Dy = require('../dy/Dy');

let Test = {
    log() {
        let d = new Date();
        let file = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
        Log.setFile('log-comment-test-' + file + '.txt');
    },

    line() {
        Common.log('----------');
    },

    show(title, lines) {
        let content = (lines || []).join('\n');
        Common.log(title);
        Common.log(content);
        try {
            FloatDialogs.show(title, content || '无内容');
        } catch (e) {
            Common.log('弹窗失败', e, e.message);
            System.toastLong(title + '：请看日志');
        }
    },

    currentMode() {
        try {
            return System.getAccessibilityMode() || '';
        } catch (e) {
            return '';
        }
    },

    modeName() {
        let mode = this.currentMode();
        return mode === '!fast' ? '复杂模式(!fast)' : '简单模式(fast)';
    },

    isCommentPanelOpen() {
        if (UiSelector().textContains('发条评论').isVisibleToUser(true).findOne()) {
            return true;
        }
        if (UiSelector().text('回复').isVisibleToUser(true).findOne()) {
            return true;
        }
        if (UiSelector().desc('关闭').isVisibleToUser(true).findOne() && UiSelector().textContains('评论').isVisibleToUser(true).findOne()) {
            return true;
        }
        return false;
    },

    ensureCommentOpen() {
        if (this.isCommentPanelOpen()) {
            Common.log('评论区已打开');
            return true;
        }
        try {
            Video.openComment(true);
        } catch (e) {
            Common.log('打开评论区失败', e, e.message);
            this.show('打开评论区失败', ['请先进入一个抖音作品页，再点悬浮窗运行。', String(e.message || e)]);
            return false;
        }
        System.sleep(1500);
        if (!this.isCommentPanelOpen()) {
            this.show('打开评论区失败', ['没有识别到评论区，请手动打开评论区后再测。']);
            return false;
        }
        return true;
    },

    formatItem(item, index) {
        let n = index + 1;
        let nick = item.nickname || '';
        let content = item.content || '';
        let ip = item.ip || '';
        let date = item.date || '';
        let time = item.time || 0;
        let extra = date || (time ? (time + '秒前') : '');
        return n + '. ' + nick + ' | ' + extra + ' | ' + ip + '\n   ' + content;
    },

    dumpList(title, list) {
        let lines = [title, '数量：' + (list ? list.length : 0), this.modeName()];
        if (!list || !list.length) {
            lines.push('没有读到评论');
            return lines;
        }
        for (let i = 0; i < list.length && i < 8; i++) {
            lines.push(this.formatItem(list[i], i));
        }
        if (list.length > 8) {
            lines.push('... 其余 ' + (list.length - 8) + ' 条只写日志');
        }
        return lines;
    },

    detect() {
        Comment.detectNewLayout();
        let avatar = Common.id('avatar').isVisibleToUser(true).findOne();
        let scroll = Common.commentScrollTag();
        let title = '';
        try {
            title = Dy.getDesc() || '';
        } catch (e) {
            title = '';
        }
        let count = 0;
        try {
            count = Video.getCommentCount();
        } catch (e) {
            count = -1;
        }
        return {
            mode: this.modeName(),
            layout: Comment.isNew ? '新版(无avatar)' : '旧版(有avatar)',
            hasAvatar: !!avatar,
            commentOpen: this.isCommentPanelOpen(),
            scrollClass: scroll ? scroll.className() : '未找到',
            title: title,
            commentCount: count,
        };
    },

    testLayout() {
        this.log();
        let info = this.detect();
        this.show('1.检测布局', [
            '无障碍：' + info.mode,
            '评论布局：' + info.layout,
            'avatar节点：' + (info.hasAvatar ? '有' : '无'),
            '评论区：' + (info.commentOpen ? '已打开' : '未打开'),
            '滑动容器：' + info.scrollClass,
            '视频标题：' + (info.title || '无'),
            '评论数：' + info.commentCount,
        ]);
    },

    testOpen() {
        this.log();
        if (!this.ensureCommentOpen()) {
            return;
        }
        let info = this.detect();
        this.show('2.打开评论区', [
            '结果：已打开',
            '无障碍：' + info.mode,
            '评论布局：' + info.layout,
            '滑动容器：' + info.scrollClass,
            '评论数：' + info.commentCount,
        ]);
    },

    testTop3() {
        this.log();
        if (!this.ensureCommentOpen()) {
            return;
        }
        let info = this.detect();
        let list = Comment.getTopComments(3) || [];
        let lines = this.dumpList('3.前3条热评（仅一级）', list);
        lines.splice(1, 0, '布局：' + info.layout, '视频标题：' + (info.title || '无'), '评论数：' + info.commentCount);
        if (list.length < 3) {
            lines.push('不足3条。第一屏不够时会再滑一屏；两屏仍不足则热评不成立。');
        }
        this.show('3.前3条热评', lines);
    },

    testList() {
        this.log();
        if (!this.ensureCommentOpen()) {
            return;
        }
        Comment.detectNewLayout();
        let first = CommentNew.getList(true) || [];
        let all = CommentNew.getList(false) || [];
        let lines = ['4.当前屏评论', this.modeName(), '布局：' + (Comment.isNew ? '新版' : '旧版')];
        lines = lines.concat(this.dumpList('一级评论', first));
        lines.push('');
        lines = lines.concat(this.dumpList('全部解析（含可能的二级）', all));
        this.show('4.当前屏评论', lines);
    },

    testSwipe() {
        this.log();
        if (!this.ensureCommentOpen()) {
            return;
        }
        Comment.detectNewLayout();
        let before = CommentNew.getList(true) || [];
        let tag = Common.commentScrollTag();
        Common.log('滑动容器', tag ? tag.className() : '无');
        let down = Common.swipeCommentListOp();
        System.sleep(1500);
        let after = CommentNew.getList(true) || [];
        let back = Comment.scrollCommentListBack();
        System.sleep(1000);
        let backList = CommentNew.getList(true) || [];
        let lines = [
            '5.评论区滑动',
            this.modeName(),
            '滑动容器：' + (tag ? tag.className() : '未找到'),
            '下滑：' + (down ? '成功' : '失败'),
            '回滑：' + (back ? '成功' : '失败'),
            '',
        ];
        lines = lines.concat(this.dumpList('下滑前', before));
        lines.push('');
        lines = lines.concat(this.dumpList('下滑后', after));
        lines.push('');
        lines = lines.concat(this.dumpList('回滑后', backList));
        this.show('5.评论区滑动', lines);
    },

    testMode() {
        this.log();
        if (!this.ensureCommentOpen()) {
            return;
        }
        let origin = this.currentMode() || 'fast';
        System.setAccessibilityMode('fast');
        System.sleep(400);
        Comment.detectNewLayout();
        let simple = Comment.getTopComments(3) || [];
        let simpleLayout = Comment.isNew ? '新版' : '旧版';

        System.setAccessibilityMode('!fast');
        System.sleep(400);
        Comment.detectNewLayout();
        let complex = Comment.getTopComments(3) || [];
        let complexLayout = Comment.isNew ? '新版' : '旧版';

        System.setAccessibilityMode(origin);
        let lines = ['6.简单/复杂模式对比'];
        lines = lines.concat(this.dumpList('简单模式(fast) 布局=' + simpleLayout, simple));
        lines.push('');
        lines = lines.concat(this.dumpList('复杂模式(!fast) 布局=' + complexLayout, complex));
        this.show('6.简单/复杂模式对比', lines);
    },

    testAvatar() {
        this.log();
        if (!this.ensureCommentOpen()) {
            return;
        }
        Comment.containers = [];
        let list = Comment.getList(0) || [];
        if (!list.length) {
            this.show('7.点击头像', ['没有读到评论，无法点击头像']);
            return;
        }
        let item = list[0];
        Common.log('准备进入', item.nickname, item.content);
        let ok = false;
        try {
            ok = Comment.intoUserPage(item);
        } catch (e) {
            Common.log('进入用户页失败', e, e.message);
            this.show('7.点击头像', ['进入失败：' + (e.message || e), item.nickname]);
            return;
        }
        System.sleep(1500);
        this.show('7.点击头像', [
            '第一条：' + item.nickname,
            '内容：' + (item.content || ''),
            '结果：' + (ok ? '已点击头像，请看是否进入主页' : '点击失败'),
            '测完可手动返回评论区',
        ]);
    },

    testClose() {
        this.log();
        if (!this.isCommentPanelOpen()) {
            this.show('8.关闭评论区', ['当前不像评论区，未执行关闭']);
            return;
        }
        let ok = Comment.closeCommentWindow();
        System.sleep(800);
        this.show('8.关闭评论区', [
            'closeCommentWindow：' + (ok ? '已点击关闭' : '未找到关闭按钮'),
            '关闭后评论区：' + (this.isCommentPanelOpen() ? '仍在' : '已关闭'),
        ]);
    },

    testCombo() {
        this.log();
        let lines = ['9.组合测试'];
        if (!this.ensureCommentOpen()) {
            return;
        }
        let info = this.detect();
        lines.push('无障碍：' + info.mode);
        lines.push('布局：' + info.layout);
        lines.push('标题：' + (info.title || '无'));
        lines.push('评论数：' + info.commentCount);
        lines.push('');

        let top = Comment.getTopComments(3) || [];
        lines = lines.concat(this.dumpList('前3条热评', top));
        lines.push('');

        let down = Common.swipeCommentListOp();
        System.sleep(1200);
        let after = CommentNew.getList(true) || [];
        lines.push('下滑：' + (down ? '成功' : '失败'));
        lines = lines.concat(this.dumpList('下滑后一级评论', after));
        lines.push('');

        let back = Comment.scrollCommentListBack();
        System.sleep(800);
        lines.push('回滑：' + (back ? '成功' : '失败'));

        let closed = Comment.closeCommentWindow();
        System.sleep(600);
        lines.push('关闭：' + (closed ? '已点关闭' : '未找到关闭'));
        lines.push('关闭后：' + (this.isCommentPanelOpen() ? '评论区仍在' : '评论区已关'));
        this.show('9.组合测试', lines);
    },
};

module.exports = Test;
