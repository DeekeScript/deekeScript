var deekeStatistics = {
    /**
     * 统一转成 JS 数字，避免 Rhino 里 Java 数值导致 JSON 序列化失败
     * @param {any} value
     * @returns {number}
     */
    toNumber(value) {
        let n = Number(value);
        return isNaN(n) ? 0 : n;
    },

    getDate() {
        let d = new Date();
        let m = d.getMonth() + 1;
        let date = d.getDate();
        return (m >= 10 ? m : ('0' + m)) + '.' + (date >= 10 ? date : ('0' + date));
    },

    /**
     * @param {string} key
     */
    inc(key) {
        let time = this.getDate();
        let count = this.toNumber(Storage.getInteger(key + time));
        Storage.putInteger(key + time, count + 1);
    },

    viewVideo() {
        this.inc('s_viewVideo');
    },

    viewTargetVideo() {
        this.inc('s_viewTargetVideo');
    },

    zan() {
        this.inc('s_zan');
    },

    comment() {
        this.inc('s_comment');
    },

    zanComment() {
        this.inc('s_zanComment');
    },

    privateMsg() {
        this.inc('s_privateMsg');
    },

    focus() {
        this.inc('s_focus');
    },

    viewUser() {
        this.inc('s_viewUser');
    },

    getData(time) {
        time = time || this.getDate();
        return {
            s_viewVideo: this.toNumber(Storage.getInteger('s_viewVideo' + time)),
            s_viewTargetVideo: this.toNumber(Storage.getInteger('s_viewTargetVideo' + time)),
            s_zan: this.toNumber(Storage.getInteger('s_zan' + time)),
            s_comment: this.toNumber(Storage.getInteger('s_comment' + time)),
            s_zanComment: this.toNumber(Storage.getInteger('s_zanComment' + time)),
            s_privateMsg: this.toNumber(Storage.getInteger('s_privateMsg' + time)),
            s_focus: this.toNumber(Storage.getInteger('s_focus' + time)),
            s_viewUser: this.toNumber(Storage.getInteger('s_viewUser' + time)),
        }
    },
    getWeekDate() {
        let dates = [];
        let now = new Date();
        // 含今天在内的近 7 天，按时间正序
        for (let i = 6; i >= 0; i--) {
            let date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
            let month = ("0" + (date.getMonth() + 1)).slice(-2);
            let day = ("0" + date.getDate()).slice(-2);
            dates.push(month + "." + day);
        }
        return dates;
    },

    getWeekData() {
        let dates = this.getWeekDate();
        let data = [];
        for (let i = 0; i < dates.length; i++) {
            data.push([dates[i], this.getData(dates[i])]);
        }

        let res = {};
        let ids = ['s_viewVideo', 's_viewTargetVideo', 's_zan', 's_comment', 's_zanComment', 's_privateMsg', 's_focus', 's_viewUser'];
        for (let i = 0; i < ids.length; i++) {
            res[ids[i]] = [];
            for (let j = 0; j < data.length; j++) {
                res[ids[i]].push([data[j][0], data[j][1][ids[i]]]);
            }
        }
        return res;
    },

    dataList() {
        let data = this.getData(this.getDate());
        let weekData = this.getWeekData();
        //weight最大24
        return [
            {
                'title': '今日累计视频',
                'weight': 12,
                'checked': true,
                'value': data['s_viewVideo'],
                'data': weekData['s_viewVideo'],
            },
            {
                'title': '今日目标视频',
                'weight': 12,
                'value': data['s_viewTargetVideo'],
                'data': weekData['s_viewTargetVideo'],
            },
            {
                'title': '今日点赞',
                'weight': 8,
                'value': data['s_zan'],
                'data': weekData['s_zan'],
            },
            {
                'title': '今日评论',
                'count': 1,
                'weight': 8,
                'value': data['s_comment'],
                'data': weekData['s_comment'],
            },
            {
                'title': '今日赞评论',
                'weight': 8,
                'value': data['s_zanComment'],
                'data': weekData['s_zanComment'],
            },
            {
                'title': '今日私信',
                'weight': 8,
                'value': data['s_privateMsg'],
                'data': weekData['s_privateMsg'],
            },
            {
                'title': '今日关注',
                'count': 1,
                'weight': 8,
                'value': data['s_focus'],
                'data': weekData['s_focus'],
            },
            {
                'title': '今日访问',
                'weight': 8,
                'value': data['s_viewUser'],
                'data': weekData['s_viewUser'],
            },
        ];
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = deekeStatistics;
}
