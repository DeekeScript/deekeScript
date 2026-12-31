let CommentNew = {
    /** @type {any} */
    currentComment: {},

    /**
     * 针对childs有多重情况
     * 第1种：只有一个昵称（可能有“朋友”、“相互关注”等内容），都是同一行
     * 第2种：无昵称的情况（其他内容都有）
     * 第3种：有昵称（可能携带“朋友”等标签）、文字评论（可能带“首评”）
     * 第4种：有昵称（可能携带“朋友”等标签）、图评论（可能带“首评”）
     * 第5种：时间、ip、回复
     * 第6种：全部内容（昵称有多重情况、内容也是）
     * 昵称的clickable是true、时间/ip/回复位置可以很好地利用
     * 部分机型昵称是可点击 Button，不只是 TextView
     * @param {UiObject[]} childs
     * @param {number} index
     * @returns {any}
     */
    streamComment(childs, index) {
        if (index === undefined) {
            index = 0;
        }
        if (index > childs.length - 1) {
            return this.currentComment;
        }

        let node = childs[index];
        let text = node && node.text() ? String(node.text()) : '';

        if (node.isClickable() && text && text !== '回复' && text.indexOf('展开') !== 0) {
            this.currentComment = {};
            this.currentComment.nickname = text;
            for (let i = index + 1; i < childs.length; i++) {
                let b = node.bounds();
                let nb = childs[i].bounds();
                if (nb.centerY() > b.top && nb.centerY() < b.bottom) {
                    index++;
                } else {
                    break;
                }
            }
            return this.streamComment(childs, ++index);
        }

        if (childs.length > index + 1 && String(childs[index + 1].text() || '').indexOf(' · ') == 0) {
            this.currentComment.date = text;
            this.currentComment.ip = childs[index + 1].text();
            let tmp = this.currentComment;
            this.currentComment = {};
            return tmp;
        }

        if (text == '首评' || text == '我' || text == '我的' || text == '作者' || text.indexOf('展开') == 0) {
            return this.streamComment(childs, ++index);
        }

        this.currentComment.content = text;
        return this.streamComment(childs, ++index);
    },

    collectChildTexts(container) {
        // 评论文本在头像容器内部，不能只用 children()，否则只能拿到昵称/时间/IP，读不到正文
        let found = container.find(UiSelector().filter((v) => {
            let cls = v.className();
            let text = v.text();
            if (!text) {
                return false;
            }
            if (cls == 'android.widget.TextView') {
                return true;
            }
            return (cls == 'android.widget.Button' || cls == '按钮') && v.isClickable();
        })) || [];

        let childs = [];
        for (let i = 0; i < found.length; i++) {
            childs.push(found[i]);
        }
        childs.sort((a, b) => {
            let ta = a.bounds().top - b.bounds().top;
            if (ta !== 0) {
                return ta;
            }
            return a.bounds().left - b.bounds().left;
        });
        return childs;
    },

    isFirstLevel(container) {
        let b = container.bounds();
        return b.left < Device.width() * 0.12 && b.width() > Device.width() * 0.7;
    },

    avatarCount(container) {
        let found = container.find(UiSelector().descContains('的头像')) || [];
        if (typeof found.size === 'function') {
            return found.size();
        }
        return found.length || 0;
    },

    /**
     * @param {boolean} onlyFirstLevel 热评只取一级评论
     * @returns {{nickname:string,content?:string,date:string,ip:string,container:UiObject}[]}
     */
    getList(onlyFirstLevel) {
        // 带图评论可见部分往往只有头像、昵称、正文 3 个子节点，时间/IP 被图片顶出屏幕
        let contains = UiSelector().className('android.view.View').filter((v) => {
            return v.parent()
                && v.parent().className() == 'android.view.View'
                && !!v.children().findOne(UiSelector().descContains('的头像'));
        }).isVisibleToUser(true).find();

        Log.log('新评论数量：', contains.length);
        let contents = [];
        for (let i = 0; i < contains.length; i++) {
            if (this.avatarCount(contains[i]) !== 1) {
                continue;
            }
            if (onlyFirstLevel && !this.isFirstLevel(contains[i])) {
                continue;
            }
            let childs = this.collectChildTexts(contains[i]);
            this.currentComment = {};
            let data = this.streamComment(childs, 0);
            data.container = contains[i];
            if (!data.nickname || !data.content) {
                continue;
            }
            contents.push(data);
        }
        contents.sort((a, b) => {
            let aa = a.container.bounds();
            let bb = b.container.bounds();
            if (aa.top !== bb.top) {
                return aa.top - bb.top;
            }
            return aa.left - bb.left;
        });
        return contents;
    },
};

module.exports = CommentNew;
