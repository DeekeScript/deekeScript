let Common = require('./Common');
let CommentNew = require('./CommentNew');
let Comment = {
    tag: null,
    isNew: false,
    detectNewLayout() {
        let tag = Common.id('avatar').isVisibleToUser(true).findOne();
        this.isNew = !tag;
        Common.log('评论区布局', this.isNew ? '新版' : '旧版');
        return this.isNew;
    },
    getTime(timeText) {
        let now = new Date();
        let incSecond = 0;

        let time = timeText;
        if (!time) {
            let timeTag = this.getTimeTag();
            if (!timeTag) {
                return 0;
            }
            time = timeTag.text();
        }
        if (time.indexOf('分钟前') !== -1) {
            incSecond = parseInt(time) * 60;

        } else if (time.indexOf('小时前') !== -1) {
            incSecond = parseInt(time) * 3600;

        } else if (time.indexOf('刚刚') !== -1) {
            incSecond = 0;

        } else if (time.indexOf('天前') !== -1) {
            incSecond = parseInt(time) * 86400;

        } else if (time.indexOf('昨天') !== -1) {
            let t = time.replace('昨天', '').split(':');
            incSecond =
                86400 -
                // @ts-ignore
                t[0] * 3600 -
                // @ts-ignore
                t[1] * 60 +
                now.getHours() * 3600 +
                now.getMinutes() * 60;
        } else if (/^\d{4}年\d{1,2}月\d{1,2}日$/.test(time)) {
            let formatted = time.replace('年', '-').replace('月', '-').replace('日', '');
            incSecond = new Date().getTime() / 1000 - new Date(formatted).getTime() / 1000;
        } else if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(time)) {
            incSecond = new Date().getTime() / 1000 - new Date(time).getTime() / 1000;
        } else if (/^\d{1,2}月\d{1,2}日$/.test(time)) {
            const year = now.getFullYear();
            let formatted = year + '-' + time.replace('月', '-').replace('日', '');
            incSecond = new Date().getTime() / 1000 - new Date(formatted).getTime() / 1000;
        }

        return incSecond;
    },
    atUser(tag, atUser) {
        let account = [atUser];
        Common.log('开始@用户', account);
        for (let i in account) {
            if (!account[i]) {
                continue;
            }
            System.setClip('@' + account[i]);
            System.sleep(1000);
            tag.paste();
            System.sleep(2000);

            let selectTag = UiSelector().id('com.ss.android.ugc.aweme:id/tv_name').findOne();
            if (selectTag) {
                console.log('CheckBox');
                Gesture.click(selectTag.bounds().left + selectTag.bounds().width() * Math.random(), selectTag.bounds().top + selectTag.bounds().height() * Math.random());
                System.sleep(1000);
            }
        }
    },

    commentMsg(msg, atUser, img) {
        let iptTag = UiSelector().className('android.widget.EditText').isVisibleToUser(true).filter(v => {
            return v.isEditable();
        }).findOne();

        if (!iptTag) {
            iptTag = UiSelector().className('android.widget.TextView').textMatches(/[\s\S]+/).filter(v => {
                return v.bounds().bottom > Device.height() * 0.95;
            }).isVisibleToUser(true).findOne();
            Log.log('iptTag', iptTag);

            //作者仅允许粉丝评论,作者仅允许互关朋友评论,作者仅允许互相关注的人评论
            if (UiSelector().textContains('作者仅允许').filter(v => {
                return v.text().indexOf('作者仅允许') == 0;
            }).isVisibleToUser(true).findOne()) {
                Log.log('作者仅允许粉丝评论1');
                return false;
            }
            iptTag = iptTag.parent();
        }

        //作者仅允许粉丝评论,作者仅允许互关朋友评论,作者仅允许互相关注的人评论
        if (UiSelector().textContains('作者仅允许').filter(v => {
            return v.text().indexOf('作者仅允许') == 0;
        }).isVisibleToUser(true).findOne()) {
            Log.log('作者仅允许粉丝评论2');
            return false;
        }

        if (iptTag.isClickable()) {
            iptTag.click();
            Log.log('输入框点击成功');
        } else {
            Common.click(iptTag);
            Log.log('输入框不能点击, 使用click 函数点击');
        }

        Common.sleep(1500 + 500 * Math.random());
        iptTag = UiSelector().className('android.widget.EditText').isVisibleToUser(true).filter(v => {
            return v.isEditable();
        }).findOne();

        if (!iptTag) {
            Common.sleep(1500 + 500 * Math.random());
            iptTag = UiSelector().className('android.widget.EditText').filter(v => {
                return v.isEditable();
            }).findOne();
        }

        if (!iptTag) {
            Common.back();
            Common.sleep(1000);
            return false;
        }

        //获取是否评论图片
        Common.log("带图评论：" + img, atUser);
        let func = null;
        if (img) {
            func = Common.selectPhoto(img);
            iptTag.click();
            Common.sleep(100);
        }

        try {
            Common.log('msg', msg);
            if (msg) {
                Common.sleep(200 + 50 * Math.random());
                System.setClip(msg);
                Log.log('评论部分：', msg, atUser);
                iptTag.paste();
                if (atUser) {
                    Common.sleep(200 + 50 * Math.random());
                    this.atUser(iptTag, atUser);
                }

                Common.sleep(200 + 50 * Math.random());
            } else {
                if (atUser) {
                    this.atUser(iptTag, atUser);
                }
            }

            Common.sleep(500 + Math.random() * 1000);
            Common.sleep(500 + Math.random() * 500);

            let btnTag = UiSelector().className('android.widget.TextView').isVisibleToUser(true).text('发送').findOne();
            Gesture.click(btnTag.bounds().left + btnTag.bounds().width() * Math.random(), btnTag.bounds().top + btnTag.bounds().height() * Math.random());
            Common.sleep(500 + 500 * Math.random());

            //查看dg0位置有没有下来
            iptTag = UiSelector().className('android.widget.EditText').isVisibleToUser(true).filter(v => {
                return v.isEditable();
            }).findOne();
            if (iptTag && iptTag.bounds().top < Device.height() * 2 / 3) {
                Common.back();
                Common.log("点击失败：返回");
            }
        } catch (e) {
            Log.log(e);
        }
        if (func) {
            func();
        }
        Common.sleep(1000 + 1000 * Math.random());
        return true;
    },
    containers: [],
    collectOldVisibleComments() {
        let contains = UiSelector().className('android.widget.FrameLayout').filter(v => {
            return v.desc() && v.children().findOne(Common.id('avatar'));
        }).isVisibleToUser(true).find();

        let items = [];
        for (let i in contains) {
            this.tag = contains[i];
            let nickname = this.getNickname();
            let content = this.getContent();
            if (!content) {
                continue;
            }
            items.push({
                nickname: nickname || '',
                content: content,
                isSelf: this.isSelf(contains[i], nickname),
            });
        }
        return items;
    },

    mapNewComments(onlyFirstLevel) {
        let items = CommentNew.getList(onlyFirstLevel);
        let result = [];
        for (let i = 0; i < items.length; i++) {
            result.push({
                nickname: items[i].nickname || '',
                content: items[i].content || '',
                tag: items[i].container,
                ip: String(items[i].ip || '').replace(' · ', ''),
                time: this.getTime(items[i].date),
                isAuthor: this.isAuthor(items[i].container, items[i].nickname),
                isSelf: this.isSelf(items[i].container, items[i].nickname),
            });
        }
        return result;
    },

    collectVisibleComments(result, seen, limit) {
        let items = this.isNew ? this.mapNewComments(true) : this.collectOldVisibleComments();
        if (!items.length && !this.isNew) {
            this.isNew = true;
            items = this.mapNewComments(true);
        }
        for (let i = 0; i < items.length; i++) {
            let nickname = items[i].nickname || '';
            let content = items[i].content || '';
            if (!content || items[i].isSelf || this.isSelfComment(items[i])) {
                continue;
            }
            let key = nickname + '_' + content;
            if (seen[key] || seen[content]) {
                continue;
            }
            seen[key] = true;
            seen[content] = true;
            result.push({
                nickname: nickname,
                content: content,
            });
            if (result.length >= limit) {
                break;
            }
        }
        return result;
    },

    scrollCommentListBack() {
        let tag = Common.commentScrollTag();
        if (!tag) {
            Common.log('评论区回滑失败');
            return false;
        }
        return tag.scrollBackward();
    },

    getTopComments(limit) {
        limit = limit || 3;
        this.detectNewLayout();
        let result = [];
        let seen = {};
        this.collectVisibleComments(result, seen, limit);
        Common.log('第一屏热评数量', result.length);
        if (result.length < limit) {
            Common.log('第一屏评论不足3条，滑动一屏继续读取');
            if (Common.swipeCommentListOp()) {
                Common.sleep(1500 + 500 * Math.random());
                this.collectVisibleComments(result, seen, limit);
                this.scrollCommentListBack();
                Common.sleep(800 + 400 * Math.random());
            }
            Common.log('两屏热评数量', result.length);
        }
        Common.log('读取前几条评论', result.length);
        return result;
    },

    expandComments() {
        let moreTag = UiSelector().text('已折叠部分评论').isVisibleToUser(true).findOne();
        if (moreTag) {
            Common.log('点击展开');
            Common.click(moreTag);
            Common.sleep(3000 + Math.random() * 1500);
        }

        let secondListTag = UiSelector().descContains('展开').descContains('条回复').isVisibleToUser(true).find();
        if (!secondListTag || secondListTag.length == 0) {
            secondListTag = UiSelector().textContains('展开').textContains('条回复').isVisibleToUser(true).find();
        }
        if (secondListTag && secondListTag.length > 0) {
            Common.log('二级评论数量：', secondListTag.length);
            for (let i in secondListTag) {
                let tag = secondListTag[i].parent() || secondListTag[i];
                if (tag) {
                    tag.click();
                    Common.sleep(3000 + Math.random() * 1500);
                }
            }
        }
    },

    commentArea(tag) {
        if (!tag) {
            return 0;
        }
        try {
            let b = tag.bounds();
            return b.width() * b.height();
        } catch (e) {
            return 0;
        }
    },

    isBetterCommentNode(next, prev) {
        let nextArea = this.commentArea(next.tag);
        let prevArea = this.commentArea(prev.tag);
        if (nextArea > 0 && (prevArea <= 0 || nextArea < prevArea)) {
            return true;
        }
        if (prev.isSelf && !next.isSelf) {
            return true;
        }
        if (prev.isAuthor && !next.isAuthor && nextArea > 0 && nextArea <= prevArea) {
            return true;
        }
        return false;
    },

    pushUniqueComment(contents, data, type) {
        if (!data.nickname) {
            Common.log('评论区nickname无');
            return;
        }
        if (this.containers && this.containers.length > 100) {
            this.containers.shift();
        }
        let key = data.nickname + '_' + data.content + '_' + type;
        if (this.containers.includes(key)) {
            for (let i = 0; i < contents.length; i++) {
                if (contents[i].nickname == data.nickname && contents[i].content == data.content) {
                    if (this.isBetterCommentNode(data, contents[i])) {
                        contents[i] = data;
                        Common.log('替换为更精确的评论节点', data.nickname, data.isSelf, data.isAuthor);
                    } else {
                        Common.log('已存在');
                    }
                    return;
                }
            }
            Common.log('已存在');
            return;
        }
        contents.push(data);
        this.containers.push(key);
    },

    getListOld(type) {
        let contains = UiSelector().filter(v => {
            return (v.className() == 'android.view.ViewGroup' || v.className() == 'android.widget.FrameLayout') && v.desc() && v.children().findOne(Common.id('avatar'));
        }).isVisibleToUser(true).find();

        Common.log("数量：", contains.length);
        let contents = [];
        for (let i in contains) {
            this.tag = contains[i];
            let data = {
                tag: contains[i],
                nickname: this.getNickname(),
                content: this.getContent(),
                isAuthor: this.isAuthor(contains[i], this.getNickname()),
                isSelf: this.isSelf(contains[i], this.getNickname()),
                ip: this.getIp(),
                time: this.getTime(),
            };
            Common.log("评论读取到的数据：", data.nickname, data.content, data.ip, data.time, data.isAuthor, data.isSelf);
            this.pushUniqueComment(contents, data, type);
        }
        return this.sortCommentsByPosition(contents);
    },

    sortCommentsByPosition(contents) {
        contents.sort((a, b) => {
            let aa = a.tag && a.tag.bounds ? a.tag.bounds() : { top: 0, left: 0 };
            let bb = b.tag && b.tag.bounds ? b.tag.bounds() : { top: 0, left: 0 };
            if (aa.top !== bb.top) {
                return aa.top - bb.top;
            }
            return aa.left - bb.left;
        });
        return contents;
    },

    getListNew(type) {
        // 留痕和回复按界面从上到下处理当前屏评论，包含已展开的二级评论
        let items = this.mapNewComments(false);
        Common.log('新评论读取数量', items.length);
        let contents = [];
        for (let i = 0; i < items.length; i++) {
            Common.log("评论读取到的数据：", items[i].nickname, items[i].content, items[i].ip, items[i].time, items[i].isAuthor, items[i].isSelf);
            this.pushUniqueComment(contents, items[i], type);
        }
        return this.sortCommentsByPosition(contents);
    },

    getList(type) {
        let quick = true;
        try {
            quick = !!System.isAccessibilityQuick();
        } catch (e) {
        }
        try {
            System.setAccessibilityMode('!fast');
        } catch (e) {
        }
        try {
            // 每次读取都返回当前屏可见评论，跨屏去重交给调用方
            this.containers = [];
            this.expandComments();
            this.detectNewLayout();
            let contents = this.isNew ? this.getListNew(type) : this.getListOld(type);
            if (!contents.length && !this.isNew) {
                this.isNew = true;
                contents = this.getListNew(type);
            } else if (!contents.length && this.isNew) {
                this.isNew = false;
                contents = this.getListOld(type);
            }
            Common.log('数量2：', contents.length);
            return contents;
        } finally {
            try {
                System.setAccessibilityMode(quick ? 'fast' : '!fast');
            } catch (e) {
            }
        }
    },

    getAvatarTag(tag) {
        let root = tag || this.tag;
        if (!root) {
            return null;
        }
        if (this.isNew) {
            let avatar = root.findOne(UiSelector().descContains('的头像'));
            if (avatar) {
                return avatar;
            }
            return root.findOne(UiSelector().clickable(true).filter((v) => {
                let cls = v.className();
                return (cls == 'android.widget.Button' || cls == '按钮') && !v.text();
            }));
        }
        return root.children().findOne(Common.id('avatar'));
    },

    intoUserPage(data) {
        let headTag = this.getAvatarTag(data.tag);
        if (!headTag) {
            Common.log('没有找到评论头像');
            return false;
        }
        let res = headTag.click();
        Common.sleep(3000 + 1000 * Math.random());
        return res;
    },

    /**
     * 返回昵称控件，也可以通过TextView的第一个的方式来返回，注意这个可以被点击，另外如果isVisibleToUser为false也能点击
     * @returns Object
     */
    getNicknameTag() {
        // return this.tag.children().findOne(Common.id('title'));
        let tag = Common.id('title').filter(v => {
            return v.bounds().left >= this.tag.bounds().left && v.bounds().right <= this.tag.bounds().right
                && v.bounds().top >= this.tag.bounds().top && v.bounds().bottom <= this.tag.bounds().bottom;
        }).findOne();

        if (!tag) {
            tag = Common.id('2fj').filter(v => {
                return v.bounds().left >= this.tag.bounds().left && v.bounds().right <= this.tag.bounds().right
                    && v.bounds().top >= this.tag.bounds().top && v.bounds().bottom <= this.tag.bounds().bottom;
            }).findOne();
        }
        return tag;
    },

    /**
     * 返回评论内容控件
     * @returns Object
     */
    getContentTag() {
        // return this.tag.children().findOne(Common.id('content'));
        return Common.id('content').filter(v => {
            return v.bounds().left >= this.tag.bounds().left && v.bounds().right <= this.tag.bounds().right
                && v.bounds().top >= this.tag.bounds().top && v.bounds().bottom <= this.tag.bounds().bottom;
        }).findOne();
    },

    /**
     * 获取Ip控件
     * @returns object
     */
    getIpTag() {
        // return this.tag.children().findOne(UiSelector().textContains(' · ').isVisibleToUser(true));
        return UiSelector().textContains(' · ').filter(v => {
            return v.bounds().left >= this.tag.bounds().left && v.bounds().right <= this.tag.bounds().right
                && v.bounds().top >= this.tag.bounds().top && v.bounds().bottom <= this.tag.bounds().bottom;
        }).findOne();
    },

    getIp() {
        let ipTag = this.getIpTag();
        if (ipTag) {
            return ipTag.text().replace(' · ', '');
        }
        return null;
    },

    getTimeTag() {
        // return this.tag.children().findOne(Common.id('erw'));
        return Common.id('erw').filter(v => {
            return v.bounds().left >= this.tag.bounds().left && v.bounds().right <= this.tag.bounds().right
                && v.bounds().top >= this.tag.bounds().top && v.bounds().bottom <= this.tag.bounds().bottom;
        }).findOne();
    },

    /**
     * 返回回复控件
     * @param {Object} tag 
     * @returns 
     */
    getBackTag(tag) {
        if (tag) {
            return tag.children().findOne(UiSelector().text('回复').filter(v => {
                return v.bounds().left > Device.width() / 4;
            }));
        }

        return this.tag.children().findOne(UiSelector().text('回复').filter(v => {
            return v.bounds().left > Device.width() / 4;
        }));
    },

    /**
     * 获取点赞控件  注意它的父控件可以直接使用click方法点击
     * @param {Object} tag 
     * @returns 
     */
    getZanTag(tag) {
        let root = tag || this.tag;
        if (!root) {
            return null;
        }
        let zanTag = root.children().findOne(UiSelector().className('android.widget.LinearLayout').descContains('赞'));
        if (zanTag) {
            return zanTag;
        }
        return root.findOne(UiSelector().className('android.view.View').descContains('赞').filter((v) => {
            return v.bounds() && v.bounds().left > Device.width() / 2;
        }));
    },

    /**
     * 是否是作者评论，昵称旁边会有「作者」标记
     * @param {UiObject} [tag]
     * @returns {boolean}
     */
    findNicknameTag(root, nickname) {
        if (!root) {
            return null;
        }
        if (nickname) {
            let exact = root.findOne(UiSelector().text(String(nickname)));
            if (exact) {
                return exact;
            }
        }
        return root.findOne(UiSelector().filter((v) => {
            let text = v.text();
            if (!text || text == '我' || text == '我的' || text == '回复' || text == '作者') {
                return false;
            }
            let cls = v.className();
            return v.isClickable() && (cls == 'android.widget.Button' || cls == 'android.widget.TextView' || cls == '按钮');
        }));
    },

    isBadgeOnNicknameRow(badge, nick) {
        if (!badge || !nick) {
            return false;
        }
        let bb = badge.bounds();
        let nb = nick.bounds();
        return bb.centerY() >= nb.top - 10 && bb.centerY() <= nb.bottom + 20 && bb.left >= nb.left;
    },

    isAuthor(tag, nickname) {
        let root = tag || this.tag;
        if (!root) {
            return false;
        }
        let author = root.findOne(UiSelector().text('作者'));
        if (!author) {
            return false;
        }
        return this.isBadgeOnNicknameRow(author, this.findNicknameTag(root, nickname));
    },

    /**
     * @param {{tag?:UiObject, isAuthor?:boolean}} data
     * @returns {boolean}
     */
    isAuthorComment(data) {
        if (!data) {
            return false;
        }
        if (data.tag) {
            return this.isAuthor(data.tag, data.nickname);
        }
        return !!data.isAuthor;
    },

    /**
     * 当前账号自己的评论，昵称旁边会有「我」或「我的」标记
     * @param {UiObject} [tag]
     * @returns {boolean}
     */
    isSelf(tag, nickname) {
        let root = tag || this.tag;
        if (!root) {
            return false;
        }
        let me = root.findOne(UiSelector().text('我')) || root.findOne(UiSelector().text('我的'));
        if (!me) {
            me = root.findOne(UiSelector().textContains('我的').filter((v) => {
                let text = String(v.text() || '');
                return text == '我的' || text.indexOf('我的') == 0;
            }));
        }
        if (!me) {
            return false;
        }
        return this.isBadgeOnNicknameRow(me, this.findNicknameTag(root, nickname));
    },

    /**
     * 回复时跳过自己的评论：带「我 / 我的」标记，或昵称、内容含「我的」
     * @param {{nickname?:string, content?:string, tag?:UiObject, isSelf?:boolean}} data
     * @returns {boolean}
     */
    isSelfComment(data) {
        if (!data) {
            return false;
        }
        // 读取评论时已经在复杂模式下识别过「我」标记，跳过时直接沿用
        if (data.isSelf) {
            return true;
        }
        if (data.tag && this.isSelf(data.tag, data.nickname)) {
            return true;
        }
        let nickname = String(data.nickname || '');
        let content = String(data.content || '');
        return nickname.indexOf('我的') !== -1 || content.indexOf('我的') !== -1;
    },

    /**
     * 返回昵称
     * @returns string|false
     */
    getNickname() {
        let tag = this.getNicknameTag();
        if (tag) {
            return tag.text();
        }

        return false;
    },

    /**
     * 返回评论内容
     * @returns string|false
     */
    getContent() {
        let tag = this.getContentTag();
        if (tag) {
            return tag.text();
        }
        return false;
    },

    /**
     * 获取点赞数量
     * @returns number
     */
    getZanCount() {
        let tag = this.getZanTag();
        return tag ? Common.numDeal(tag.desc()) : 0;
    },

    closeCommentWindow() {
        let closeTag = UiSelector().desc('关闭').isVisibleToUser(true).clickable(true).findOne();
        if (!closeTag) {
            closeTag = Common.id('back_btn').clickable(true).isVisibleToUser(true).findOne();
        }
        if (!closeTag) {
            return false;
        }
        return closeTag.click();
    },

    /**
     * 是否已点赞
     * @returns boolean
     */
    isZan(tag) {
        let zanTag = this.getZanTag(tag);
        if (!zanTag && tag && tag.desc) {
            zanTag = tag;
        }
        if (!zanTag) {
            return false;
        }
        Common.log('isZan', zanTag.desc());
        return String(zanTag.desc() || '').indexOf('已选中') !== -1;
    },

    /**
     * 点赞
     * @param {Object} data 
     * @returns 
     */
    clickZan(data) {
        let zanTag = this.getZanTag(data.tag);
        Common.log('zanTag', zanTag);
        zanTag && zanTag.parent() && zanTag.parent().click();
        return true;
    },
}

module.exports = Comment;