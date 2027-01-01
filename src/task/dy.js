let Common = require('../dy/Common');
let Video = require('../dy/Video');
let Comment = require('../dy/Comment');
let User = require('../dy/User');
let Dy = require('../dy/Dy');
let Statistics = require('../statistics/statistics');
let AiComment = require('../service/aiComment');
let Input = require('../service/input');

let task = {
    log() {
        let d = new Date();
        let file = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
        let allFile = "log-log-" + file + ".txt";
        Log.setFile(allFile);
    },

    ensureAccessibility() {
        if (Access.isAccessibilityServiceEnabled()) {
            return;
        }
        Common.log('未开启无障碍，停止任务');
        let openSetting = false;
        try {
            openSetting = FloatDialogs.confirm(
                '请开启无障碍',
                '当前未开启无障碍服务，任务已停止。请打开无障碍后，重新点击运行。',
                '去打开',
                '关闭',
                function () {
                    return false;
                }
            );
        } catch (e) {
            Common.log('无障碍弹窗失败', e, e.message);
        }
        if (openSetting) {
            Input.bringHostToFront();
            this.openAccessibilitySetting();
        }
        System.exit();
    },

    ensureInput() {
        Input.ensureAtTaskStart();
    },

    openAccessibilitySetting() {
        try {
            let Intent = Packages.android.content.Intent;
            let intent = new Intent(Packages.android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            App.startActivity(intent);
            Common.log('已打开无障碍设置');
        } catch (e) {
            Common.log('打开无障碍设置失败', e, e.message);
        }
    },

    pickText(contents) {
        if (!contents || contents.length == 0) {
            return '';
        }
        return contents[Math.floor(Math.random() * contents.length)];
    },

    skipTip(msg) {
        Common.log(msg);
        try {
            FloatDialogs.toast(msg);
        } catch (e) {
        }
    },

    doneTip(msg) {
        Common.log(msg);
        try {
            FloatDialogs.toastLong(msg);
        } catch (e) {
            try {
                FloatDialogs.toast(msg);
            } catch (e2) {
            }
        }
    },

    getVideoTitle(fallback) {
        let title = '';
        try {
            title = Dy.getDesc() || '';
        } catch (e) {
            Common.log('读取视频标题失败', e, e.message);
        }
        return String(title || fallback || '').trim();
    },

    getVideoCommentCount() {
        try {
            return Video.getCommentCount() || 0;
        } catch (e) {
            Common.log('读取评论数量失败', e, e.message);
            return 0;
        }
    },

    buildAiContext(ctx) {
        ctx = ctx || {};
        ctx.title = String(ctx.title || ctx.desc || this.getVideoTitle() || '').trim();
        if (ctx.commentCount === undefined || ctx.commentCount === null || ctx.commentCount === '') {
            ctx.commentCount = this.getVideoCommentCount();
        } else {
            ctx.commentCount = Number(ctx.commentCount) || 0;
        }
        let tops = [];
        try {
            tops = Comment.getTopComments(3) || [];
        } catch (e) {
            Common.log('读取前三条评论失败', e, e.message);
        }
        ctx.hotComments = tops.map((item) => {
            return item.content || '';
        }).filter((text) => {
            return !!text;
        }).slice(0, 3);
        if (ctx.hotComments.length < 3) {
            Common.log('两屏评论不足3条，不使用热评', ctx.hotComments.length);
            ctx.hotComments = [];
            ctx.hotCommentReady = false;
            return ctx;
        }
        ctx.hotCommentReady = true;
        Common.log('热评标题', ctx.title);
        Common.log('热评参考评论', ctx.hotComments.join(' | '));
        return ctx;
    },

    hasCommentType(types, value) {
        types = types || [];
        let target = String(value);
        for (let i = 0; i < types.length; i++) {
            if (String(types[i]) === target) {
                return true;
            }
        }
        return false;
    },

    pickCheckedText(types, contents, textType) {
        if (this.hasCommentType(types, textType)) {
            return this.pickText(contents);
        }
        return '';
    },

    resolveCommentText(types, contents, ctx, useAi) {
        types = types || [];
        let textType = useAi ? '1' : '0';
        if (useAi && this.hasCommentType(types, '0')) {
            let aiCtx = this.buildAiContext(ctx || {});
            if (!aiCtx.hotCommentReady) {
                Common.log('两屏评论不足3条，不使用热评，改用勾选的文字/图片/@');
                return this.pickCheckedText(types, contents, '1');
            }
            let aiMsg = AiComment.generate(aiCtx);
            if (aiMsg) {
                return aiMsg;
            }
            Common.log('AI评论生成失败，不使用预设文字');
            return '';
        }
        return this.pickCheckedText(types, contents, textType);
    },

    dealComment(cfg) {
        if (cfg.commentRate < Math.random()) {
            this.skipTip('评论概率不达标，跳过评论');
            return;
        }

        if (cfg.commentTypes.length == 0) {
            this.skipTip('没有评论内容，跳过评论');
            return;
        }

        Common.log('准备打开评论区');
        let videoTitle = this.getVideoTitle();
        let videoNickname = Dy.getNickname();
        let commentCount = this.getVideoCommentCount();
        Video.openComment(!!commentCount);
        Common.log('评论类型', cfg.commentTypes);
        let msg = this.resolveCommentText(cfg.commentTypes, cfg.commentContents, {
            nickname: videoNickname,
            desc: videoTitle,
            title: videoTitle,
            commentCount: commentCount,
        }, true);

        let atName = '';
        if (this.hasCommentType(cfg.commentTypes, '3') && cfg.commentAtNames && cfg.commentAtNames.length > 0) {
            atName = cfg.commentAtNames[Math.ceil(0.001 + Math.random() * cfg.commentAtNames.length)];
        }

        let img = undefined;
        if (this.hasCommentType(cfg.commentTypes, '2') && cfg.commentImages && cfg.commentImages.length > 0) {
            //图片评论
            img = cfg.commentImages[Math.floor(Math.random() * cfg.commentImages.length)];
        }

        if (!msg && !img && !atName) {
            this.skipTip('评论内容和图片均为空，跳过评论');
            Common.back();
            System.sleep(1000 + Math.random() * 500);
            return;
        }

        let commented = Comment.commentMsg(msg, atName, img);
        if (commented) {
            Statistics.comment();
        }
        return commented;
    },

    commentSeenKey(comment) {
        return String((comment && comment.nickname) || '') + '\n' + String((comment && comment.content) || '');
    },

    //cfg是指对评论用户的相关操作
    dealComments(nickname, cfg, backCfg, count) {
        let userCount = cfg ? count : 0;
        let backCount = backCfg ? count : 0;

        Common.log('count', count, '留痕', userCount, '回复', backCount);
        let commentsGender = [];
        let userDoneTip = false;
        let backDoneTip = false;
        let seenUser = {};
        let seenBack = {};
        while (true) {
            let pageRound = 0;
            while (pageRound++ < 40) {
            let foundNew = false;
            if (cfg && userCount > 0) {
                let comments = Comment.getList(0);
                let refresh = false;
                for (let k in comments) {
                    if (userCount <= 0) {
                        break;
                    }
                    let seenKey = this.commentSeenKey(comments[k]);
                    if (seenUser[seenKey]) {
                        continue;
                    }
                    seenUser[seenKey] = true;
                    foundNew = true;
                    let entered = false;

                    try {
                        if (comments[k].isSelf || Comment.isSelfComment(comments[k])) {
                            this.skipTip('当前账号评论，跳过：' + comments[k].nickname);
                            continue;
                        }
                        if (Comment.isAuthorComment(comments[k])) {
                            this.skipTip('作者本人评论，跳过：' + comments[k].nickname);
                            continue;
                        }

                        if (cfg.keywords && (!comments[k]['content'] || !Common.contains(comments[k]['content'], cfg.keywords))) {
                            this.skipTip('关键词不匹配，跳过：' + comments[k].nickname);
                            Common.log('数据不包含关键词：', comments[k]['content'], cfg.keywords);
                            continue;
                        }

                        if (cfg.ip && comments[k].ip && !Common.contains(comments[k].ip, cfg.ip)) {
                            this.skipTip('IP不匹配，跳过：' + comments[k].nickname);
                            Common.log('IP不匹配', comments[k].ip, cfg.ip);
                            continue;
                        }

                        //评论时间处理
                        if (cfg.minDay && comments[k].time / 86400 > cfg.minDay) {
                            this.skipTip('评论超时，跳过：' + comments[k].nickname);
                            Common.log('时间不匹配', comments[k].time / 86400, cfg.minDay);
                            continue;
                        }

                        if (Storage.getBoolean('task_dy_toker_comment_' + nickname + '_' + comments[k].nickname)) {
                            this.skipTip('重复用户，已跳过：' + comments[k].nickname);
                            continue;
                        }

                        Common.log('找到了关键词', comments[k]['content']);
                        Storage.putBoolean('task_dy_toker_comment_' + nickname + '_' + comments[k].nickname, true);
                        try {
                            entered = true;
                            Comment.intoUserPage(comments[k]);
                            Statistics.viewUser();
                        } catch (e) {
                            Common.log('进入用户页异常处理：', e, e.message);
                            refresh = true;
                            break;
                        }
                        //私密账号
                        if (User.isPrivate()) {
                            Common.back();
                            System.sleep(1500);
                            this.skipTip('私密账号，跳过：' + comments[k].nickname);
                            refresh = true;
                            break;
                        }

                        let gender = User.getGender();
                        commentsGender[comments[k].nickname] = gender;
                        Common.log('加入性别', comments[k].nickname, gender);

                        if (cfg.gender && !Common.contains(gender, cfg.gender)) {
                            this.skipTip('性别不匹配，跳过：' + comments[k].nickname);
                            Common.back();
                            System.sleep(1500);
                            refresh = true;
                            break;
                        }

                        userCount--;
                        Common.log('留痕剩余次数', userCount);

                        let privateRate = Math.random();
                        let focusRate = Math.random();
                        let zanRate = Math.random();
                        let commentRate = Math.random();

                        Common.log('频率', cfg);
                        if (privateRate > cfg.privateRate && focusRate > cfg.focusRate &&
                            zanRate > cfg.videoZanRate && commentRate > cfg.videoCommentRate) {
                            this.skipTip('概率不匹配，跳过：' + comments[k].nickname);
                            Common.back();
                            System.sleep(2000);
                            refresh = true;
                            break;
                        }

                        if (cfg.focusRate >= focusRate) {
                            if (User.isFocus()) {
                                Common.log('已关注');
                            } else {
                                User.focus();
                                Statistics.focus();
                                Common.log('关注了');
                                System.sleep(1500 + 2000 * Math.random());
                            }
                        }

                        if (cfg.privateRate >= privateRate) {
                            Common.log('直接操作关注和私信引流');
                            if (User.privateMsg(
                                cfg.privateTypes,
                                cfg.privateMsgs[Math.floor(Math.random() * cfg.privateMsgs.length)],
                            )) {
                                Statistics.privateMsg();
                            }
                            System.sleep(2000);
                        }

                        if (cfg.videoZanRate < zanRate && cfg.videoCommentRate < commentRate) {
                            this.skipTip('作品互动概率不匹配，跳过：' + comments[k].nickname);
                            Common.back();
                            System.sleep(2000);
                            refresh = true;
                            break;
                        }

                        System.setAccessibilityMode('!fast');
                        try {
                            Common.log('进入用户视频页面');
                            if (Video.intoUserVideo()) {
                                Common.log('有视频，直接操作视频引流');
                                if (cfg.videoZanRate >= zanRate) {
                                    Video.clickZan();
                                    Statistics.zan();
                                    Common.log('点赞了');
                                    System.sleep(1500 + 2000 * Math.random());
                                }

                                if (cfg.videoCommentRate >= commentRate) {
                                    let videoTitle = this.getVideoTitle();
                                    let videoNickname = Dy.getNickname();
                                    let commentCount = this.getVideoCommentCount();
                                    Video.openComment(!!commentCount);
                                    Common.log('开启评论窗口');
                                    let msg = this.resolveCommentText(cfg.videoCommentTypes, cfg.videoCommentContents, {
                                        nickname: videoNickname,
                                        desc: videoTitle,
                                        title: videoTitle,
                                        commentCount: commentCount,
                                    }, true);
                                    let atName = cfg.videoCommentAtNames[Math.ceil(0.001 + Math.random() * cfg.videoCommentAtNames.length)];
                                    let img = cfg.videoCommentImages[Math.floor(Math.random() * cfg.videoCommentImages.length)];
                                    if (!msg) {
                                        msg = null;
                                    }

                                    if (!this.hasCommentType(cfg.videoCommentTypes, '3')) {
                                        atName = null;
                                    }

                                    if (!this.hasCommentType(cfg.videoCommentTypes, '2')) {
                                        img = null;
                                    }
                                    if (!msg && !img && !atName) {
                                        this.skipTip('作品评论内容为空，跳过：' + comments[k].nickname);
                                        Common.back();
                                    } else if (Comment.commentMsg(msg, atName, img)) {///////////////////////////////////操作  评论视频
                                        Statistics.comment();
                                    }
                                    System.sleep(1500 + 2000 * Math.random());
                                    Common.log('评论了');
                                    Common.back();//视频页面回到用户页面
                                }
                                Common.back();//从视频页面到用户页面
                            }
                        } catch (e) {
                            Common.log('异常了', e);
                            System.sleep(2000);
                            User.backHome();
                        }

                        System.setAccessibilityMode('!fast');
                        if (User.hasHomeMarkers()) {
                            Common.back();
                            System.sleep(1000);
                        }
                        System.setAccessibilityMode('fast');
                        if (UiSelector().descContains('复制名字').findOne()) {
                            Common.back();
                            Log.log('在用户页面-，返回');
                            System.sleep(1000);
                        }
                    } catch (e) {
                        Common.log('处理评论区异常了', e, e.message);
                        //如果在用户页面，则返回
                        System.setAccessibilityMode('!fast');
                        if (User.hasHomeMarkers() || UiSelector().descContains('复制名字').findOne()) {
                            Common.back();
                            Log.log('在用户页面，返回');
                            System.sleep(1000);
                        }
                        System.setAccessibilityMode('fast');
                    }
                    if (entered) {
                        refresh = true;
                        break;
                    }
                }
                if (refresh) {
                    Common.log('留痕后重新读取当前屏评论');
                    continue;
                }
            }

            Common.log('开始处理回复', backCfg);
            if (backCfg && backCount > 0) {
                Common.log('开始处理回复2');
                let comments = Comment.getList(1);
                let refresh = false;
                for (let k in comments) {
                    if (backCount <= 0) {
                        break;
                    }
                    let seenKey = this.commentSeenKey(comments[k]);
                    if (seenBack[seenKey]) {
                        continue;
                    }
                    seenBack[seenKey] = true;
                    foundNew = true;
                    let touched = false;
                    try {
                        if (comments[k].isSelf || Comment.isSelfComment(comments[k])) {
                            this.skipTip('当前账号评论，跳过回复：' + comments[k].nickname);
                            continue;
                        }
                        if (Comment.isAuthorComment(comments[k])) {
                            this.skipTip('作者本人评论，跳过回复：' + comments[k].nickname);
                            continue;
                        }

                        if (backCfg.keywords && (!comments[k]['content'] || !Common.contains(comments[k]['content'], backCfg.keywords))) {
                            this.skipTip('回复关键词不匹配，跳过：' + comments[k].nickname);
                            Common.log('数据：', comments[k]['content'], backCfg.keywords);
                            continue;
                        }

                        Common.log('123');
                        if (backCfg.ip && comments[k].ip && !Common.contains(comments[k].ip, backCfg.ip)) {
                            this.skipTip('回复IP不匹配，跳过：' + comments[k].nickname);
                            Common.log('IP不匹配', comments[k].ip, backCfg.ip);
                            continue;
                        }

                        Common.log('124');
                        //评论时间处理
                        if (backCfg.minDay && comments[k].time / 86400 > backCfg.minDay) {
                            this.skipTip('回复评论超时，跳过：' + comments[k].nickname);
                            Common.log('时间不匹配', comments[k].time / 86400, backCfg.minDay);
                            continue;
                        }

                        Common.log('125');
                        if (Storage.getBoolean('task_dy_toker_comment_back_' + nickname + '_' + comments[k].nickname)) {
                            this.skipTip('重复用户，已跳过回复：' + comments[k].nickname);
                            continue;
                        }

                        Common.log('找到了关键词', comments[k]['content']);
                        Storage.putBoolean('task_dy_toker_comment_back_' + nickname + '_' + comments[k].nickname, true);

                        //回复和点赞查看性别是否符合，不符合则不操作
                        let gender = commentsGender[comments[k].nickname];
                        Common.log('数组获取性别：', gender);
                        if (!["0", "1", "2"].includes(gender)) {
                            //进入用户中心查看性别
                            try {
                                Common.log('进入用户主页获取性别');
                                touched = true;
                                Comment.intoUserPage(comments[k]);
                                Statistics.viewUser();
                            } catch (e) {
                                Common.log('进入用户页异常处理2：', e, e.message);
                                refresh = true;
                                break;
                            }

                            gender = User.getGender();
                            Common.log('性别：', gender);
                            commentsGender[comments[k].nickname] = gender;
                            Common.back();
                            Common.sleep(1000);
                        }
                        Common.log('性别选项：', gender);
                        if (backCfg.gender && !backCfg.gender.includes(gender)) {
                            this.skipTip('回复性别不匹配，跳过：' + comments[k].nickname);
                            if (touched) {
                                refresh = true;
                                break;
                            }
                            continue;
                        }

                        if (comments[k].isSelf || Comment.isSelfComment(comments[k]) || Comment.isSelf(comments[k].tag, comments[k].nickname)) {
                            this.skipTip('当前账号评论，跳过回复：' + comments[k].nickname);
                            if (touched) {
                                refresh = true;
                                break;
                            }
                            continue;
                        }
                        if (Comment.isAuthorComment(comments[k]) || Comment.isAuthor(comments[k].tag, comments[k].nickname)) {
                            this.skipTip('作者本人评论，跳过回复：' + comments[k].nickname);
                            if (touched) {
                                refresh = true;
                                break;
                            }
                            continue;
                        }

                        backCount--;
                        Common.log('回复剩余次数', backCount);

                        if (backCfg.commentZanRate >= Math.random() && !Comment.isZan(comments[k].tag)) {
                            Log.log('评论赞');
                            Comment.clickZan(comments[k]);
                            Statistics.zanComment();
                            Common.sleep(1000 + 500 * Math.random());
                        }

                        if (backCfg.commentRate >= Math.random()) {
                            let backTag = comments[k].tag.findOne(UiSelector().text('回复')) || comments[k].tag.children().findOne(UiSelector().text('回复'));
                            Common.log('backTag', backTag);
                            if (backTag) {
                                touched = true;
                                backTag.click();
                                System.sleep(1500);
                                let msg = '';
                                if (backCfg.type.includes('0')) {
                                    msg = this.pickText(backCfg.comments);
                                }
                                let atName = backCfg.atUserNames[Math.floor(Math.random() * backCfg.atUserNames.length)];
                                let img = backCfg.comentImages[Math.floor(Math.random() * backCfg.comentImages.length)];

                                if (!msg) {
                                    msg = null;
                                }

                                if (!backCfg.type.includes("2")) {
                                    atName = null;
                                }

                                if (!backCfg.type.includes("1")) {
                                    img = null;
                                }

                                if (!msg && !img && !atName) {
                                    this.skipTip('回复内容为空，跳过：' + comments[k].nickname);
                                    Common.back();
                                } else if (Comment.commentMsg(msg, atName, img)) {///////////////////////////////////操作  回复评论
                                    Statistics.comment();
                                    Common.log('回复了评论');
                                }
                                System.sleep(1000);
                            }
                        } else {
                            this.skipTip('回复概率不达标，跳过：' + comments[k].nickname);
                        }
                    } catch (e) {
                        Common.log('处理回复评论异常了', e);
                        //如果发送按钮底部不在屏幕底部
                        if (UiSelector().text('发送').findOne()) {
                            Common.back();
                            Log.log('在用户页面，返回');
                            System.sleep(1000);
                        }
                    }
                    if (touched) {
                        refresh = true;
                        break;
                    }
                }
                if (refresh) {
                    Common.log('回复后重新读取当前屏评论');
                    continue;
                }
            }

            if (!foundNew) {
                break;
            }
            Common.log('当前屏继续读取评论');
            }

            if (cfg && userCount <= 0 && !userDoneTip) {
                userDoneTip = true;
                this.doneTip('前' + count + '条评论留痕已操作完');
                System.sleep(1500);
            }
            if (backCfg && backCount <= 0 && !backDoneTip) {
                backDoneTip = true;
                this.doneTip('前' + count + '条评论回复已操作完');
                System.sleep(1500);
            }

            Common.log('当前屏评论已处理完，滑动下一屏', userCount, backCount);
            if (userCount <= 0 && backCount <= 0) {
                Common.back();
                System.sleep(1000);
                Common.log('到底了');
                break;
            }
            if (!Common.swipeCommentListOp()) {
                Common.back();
                System.sleep(1000);
                Common.log('到底了');
                break;
            }
            System.sleep(1500 + 500 * Math.random());
        }
    },

    dealUserVideo(config) {
        Common.log('处理用户视频', config.user);
        if (config.user.focusRate >= Math.random()) {
            Common.log('关注用户');
            if (Video.intoLocalUserPage()) {
                Statistics.viewUser();
                if (config.user.ip.length > 0 && config.user.ip[0] != '') {
                    let ipTag = UiSelector().textContains('IP：').isVisibleToUser(true).findOne();
                    Common.log('ipTag', ipTag);
                    if (!ipTag || !config.user.ip.includes(ipTag.text().replace('IP：', ''))) {
                        Common.back(1);
                        Common.sleep(2000);
                        this.skipTip('博主IP不匹配，跳过');
                        return;
                    }
                }

                if (config.user.gender) {
                    let genderTag = UiSelector().text('女').isVisibleToUser(true).findOne() || UiSelector().text('男').isVisibleToUser(true).findOne();
                    Common.log('genderTag', genderTag);
                    let gender = "2";
                    if (genderTag && genderTag.text() == '男') {
                        gender = "1";
                    } else if (genderTag && genderTag.text() == '女') {
                        gender = "0";
                    }

                    if (!config.user.gender.includes(gender)) {
                        Common.back(1);
                        Common.sleep(2000);
                        this.skipTip('博主性别不匹配，跳过');
                        return;
                    }
                }

                if (User.isFocus()) {
                    Common.back();
                    Common.sleep(1000);
                    Common.log('已关注');
                } else {
                    User.focus();
                    Statistics.focus();
                    Common.sleep(2000 + 2000 * Math.random());
                    Common.back();
                    Common.sleep(1000);
                    Common.log('关注用户完成');
                }
            }
        }

        if (config.user.zanRate >= Math.random()) {
            if (!Video.isZan()) {
                Common.log('视频未赞');
                Video.clickZan();
                Statistics.zan();
                Common.sleep(2000 + 2000 * Math.random());
                Common.log('赞视频');
            } else {
                Common.log('已赞');
            }
        }

        if (config.user.collectRate >= Math.random()) {
            Video.collect();
            Common.sleep(2000 + 2000 * Math.random());
            Common.log('收藏视频');
        }
    },

    dealVideo(config) {
        Common.log('开始处理视频');
        if (Video.isLiving()) {
            this.skipTip('正在直播，跳过');
            return;
        }

        let nickname = Dy.getNickname();
        if (!nickname) {
            throw new Error('获取昵称失败');//不在视频页面
        }
        Statistics.viewVideo();

        let ip = Dy.getIp();
        Common.log('ip', ip);
        let alert = false;
        let skipReason = '';
        if (config.videoIp) {
            if (!ip) {
                Common.log('不在指定IP范围，跳过操作视频', ip);
                alert = true;
                skipReason = '作品IP不匹配，跳过';
            }

            if (!Common.contains(ip, config.videoIp)) {
                Common.log('不在指定IP范围，跳过操作视频', ip);
                alert = true;
                skipReason = '作品IP不匹配，跳过：' + ip;
            }
        }

        let desc = Dy.getDesc();
        Common.log('视频描述', desc);
        if (config.videoKeywords && !alert) {
            if (!desc || !Common.contains(desc, config.videoKeywords)) {
                if (!ip || !Common.contains(ip, config.videoKeywords)) {
                    alert = true;
                    skipReason = '作品关键词不匹配，跳过';
                }
            }
        }

        if (alert) {
            Common.log('找到关键词，等待', config.videoWaitSecond, '秒');
            let nextVideo = FloatDialogs.confirm('不包含关键词提示', config.videoWaitSecond + '秒后关闭，执行下一个作品', '下一个作品', '操作当前作品', (dialog) => {
                let i = 0;
                while (i++ < config.videoWaitSecond) {
                    System.sleep(1000);
                    dialog.setContent((config.videoWaitSecond - i) + '秒后关闭，执行下一个作品');
                }
                return true;
            });

            if (nextVideo) {
                this.skipTip(skipReason || '作品条件不匹配，跳过');
                return;
            }
        } else {
            Common.log('找到了关键词');
        }

        //开始操作博主
        if (config.user.toker_user) {
            System.sleep(2000);
            this.dealUserVideo(config);
        }

        Common.log('开始操作视频评论区');
        if (config.comment) {
            System.sleep(1500);
            this.dealComment(config.comment);
        }

        if (config.commentUser || config.backComment) {
            System.sleep(1500);
            if (UiSelector().className('android.widget.LinearLayout').descContains('点赞').clickable(true).isVisibleToUser(true).findOne()) {
                Video.openComment(!!Video.getCommentCount());
            }

            this.dealComments(nickname, config.commentUser, config.backComment, config.count);
        }

        Comment.closeCommentWindow();
        System.sleep(1000);
        Log.log('关闭评论区');
        Statistics.viewTargetVideo();
        return true;
    },
    run(config) {
        let videoCount = config.runVideoCount;
        if (videoCount <= 0) {
            videoCount = 999999999;//为0的时候，不限制
        }

        while (true) {
            //判断是不是在指定页面，不是则尝试返回
            this.ensureAccessibility();
            try {
                Common.log('backXPage', '剩余视频数量：', videoCount);
                System.setAccessibilityMode('fast');
                this.backXPage(config.videoType);
                Common.log('dealVideo');
                if (this.dealVideo(config)) {
                    Common.log('一个视频处理完成');
                    operatedVideoCount++;
                    Common.log('已操作视频数', operatedVideoCount);
                    if (--videoCount <= 0) {
                        Common.log('一轮视频处理完成');
                        Video.next(true);
                        return true;
                    }
                    this.clearCacheIfNeeded(config);
                }
                Video.next(true);

                System.sleep(3000 + Math.random() * 1000);
            } catch (e) {
                let msg = (e && e.message) ? String(e.message) : String(e);
                if (msg.indexOf('Script exit') !== -1 || msg.indexOf('线程中断') !== -1) {
                    throw e;
                }
                Common.log('视频操作报错了：', e, e.message);
                Video.next(true);
            }
        }
    },

    /**
     * 尝试返回5次到视频主界面，每次多停留5秒
     * @param {string} type 
     * @returns 
     */
    backXPage(type) {
        let i = 3;
        let times = 5;
        while (Common.inXPage() != type && times-- > 0) {
            Common.log('不在指定页面，尝试返回', type, times, i);
            System.sleep(i * 1000);
            i += 5;
            Common.back(1);
            Common.sleep(1500);
        }
        return true;
    },

    findVisibleText(texts, timeoutMs) {
        let start = Date.now();
        timeoutMs = timeoutMs || 3000;
        while (Date.now() - start < timeoutMs) {
            for (let i = 0; i < texts.length; i++) {
                let tag = UiSelector().text(texts[i]).isVisibleToUser(true).findOnce();
                if (!tag) {
                    tag = UiSelector().desc(texts[i]).isVisibleToUser(true).findOnce();
                }
                if (tag) {
                    return tag;
                }
            }
            System.sleep(300);
        }
        return null;
    },

    clickTag(tag) {
        if (!tag) {
            return false;
        }
        let node = tag;
        for (let i = 0; i < 6 && node; i++) {
            if (node.isClickable() && node.click()) {
                return true;
            }
            node = node.parent();
        }
        Common.click(tag);
        return true;
    },

    clickVisibleText(texts, timeoutMs) {
        let tag = this.findVisibleText(texts, timeoutMs);
        if (!tag) {
            return false;
        }
        Common.log('点击', tag.text() || tag.desc());
        return this.clickTag(tag);
    },

    cacheButtonTexts() {
        return ['清除缓存', '清空缓存', 'Clear cache', 'CLEAR CACHE'];
    },

    storageEntryTexts() {
        return ['存储占用', '存储空间', '存储', '应用存储', '存储和缓存', 'Storage'];
    },

    isDangerousClearText(text) {
        text = String(text || '');
        return text.indexOf('清除数据') !== -1
            || text.indexOf('清除全部') !== -1
            || text.indexOf('删除数据') !== -1
            || text.indexOf('清空数据') !== -1;
    },

    clickClearCacheButton(timeoutMs) {
        let tag = this.findVisibleText(this.cacheButtonTexts(), timeoutMs);
        if (!tag) {
            return false;
        }
        let label = tag.text() || tag.desc() || '';
        if (this.isDangerousClearText(label)) {
            Common.log('跳过危险清理项', label);
            return false;
        }
        if (tag.isEnabled && !tag.isEnabled()) {
            Common.log('清除缓存按钮不可用', label);
            return false;
        }
        Common.log('点击', label);
        return this.clickTag(tag);
    },

    confirmClearCacheDialog() {
        let dataClear = this.findVisibleText(['清除数据', '清除全部数据', '删除数据'], 400);
        let cacheClear = this.findVisibleText(this.cacheButtonTexts(), 200);
        if (dataClear && !cacheClear) {
            Common.log('检测到清除数据确认框，取消以免误清账号数据');
            this.clickVisibleText(['取消', 'Cancel'], 800);
            return false;
        }
        this.clickVisibleText(['确定', '确认', 'OK'], 1200);
        return true;
    },

    swipeAppInfoPage() {
        let x = Device.width() / 2;
        Gesture.swipe(x, Device.height() * 0.72, x, Device.height() * 0.38, 350);
    },

    openStorageClearPanel() {
        if (this.findVisibleText(this.cacheButtonTexts(), 600)) {
            return true;
        }
        for (let i = 0; i < 4; i++) {
            if (this.clickVisibleText(this.storageEntryTexts(), 800)) {
                System.sleep(1500);
                if (this.findVisibleText(this.cacheButtonTexts(), 2000)) {
                    return true;
                }
            }
            this.swipeAppInfoPage();
            System.sleep(600);
        }
        return !!this.findVisibleText(this.cacheButtonTexts(), 800);
    },

    clearDouyinCache() {
        let pkg = 'com.ss.android.ugc.aweme';
        Common.log('开始清除抖音缓存');
        try {
            App.openAppSetting(pkg);
            System.sleep(2000);

            if (this.clickVisibleText(['强行停止', '强制停止', '结束运行'], 1200)) {
                System.sleep(800);
                this.clickVisibleText(['确定', '确认'], 1200);
                System.sleep(1000);
            }

            if (!this.openStorageClearPanel()) {
                Common.log('未找到清除缓存入口');
            } else if (!this.clickClearCacheButton(3000)) {
                Common.log('未找到清除缓存按钮');
            } else {
                System.sleep(800);
                this.confirmClearCacheDialog();
                System.sleep(1500);
                if (this.findVisibleText(this.cacheButtonTexts(), 500)) {
                    Common.log('清除缓存面板仍在，再次点击清除缓存');
                    this.clickClearCacheButton(1500);
                    System.sleep(800);
                    this.confirmClearCacheDialog();
                    System.sleep(1200);
                }
                Common.log('抖音缓存清理完成');
            }
        } catch (e) {
            Common.log('清除抖音缓存失败', e, e.message);
        }

        App.backApp();
        System.sleep(1000);
    },

    restAndRelaunch(config) {
        let startTime = Date.parse(new Date()) / 1000;
        let sleepSecond = config.runRandomMinute / 2 + Math.random() * config.runRandomMinute / 2;
        Common.log('等待', sleepSecond, '分钟');
        while (true) {
            this.ensureAccessibility();
            Common.sleep(1000);
            if (Date.parse(new Date()) / 1000 - startTime >= sleepSecond * 60) {
                Common.log('时间已到，继续操作');
                App.launch('com.ss.android.ugc.aweme');
                Common.sleep(5000);
                break;
            }
        }
    },

    clearCacheIfNeeded(config) {
        if (!(config.clearCacheVideos > 0) || operatedVideoCount < config.clearCacheVideos) {
            return false;
        }
        Common.log('已操作', operatedVideoCount, '个视频，开始清除抖音缓存');
        App.backApp();
        this.clearDouyinCache();
        operatedVideoCount = 0;
        this.restAndRelaunch(config);
        return true;
    },
}

let config = {
    videoType: ['tuijian', 'tongcheng', 'search'][Storage.get('toker_run_mode')],
    videoIp: Storage.get('toker_video_ip') ? Storage.get('toker_video_ip').replace(/\，/g, ',').split(',') : null,
    videoKeywords: Storage.get('toker_video_keywords') ? Storage.get('toker_video_keywords').replace(/\，/g, ',').split(',') : null,
    videoWaitSecond: Storage.getInteger('toker_wait_second'),
    count: Storage.getInteger('toker_video_count'),
    runVideoCount: Storage.getInteger('toker_run_video_count'),
    runRandomMinute: Storage.getInteger('toker_run_random_minute'),
    clearCacheVideos: Storage.getInteger('toker_clear_cache_videos') || Storage.getInteger('toker_clear_cache_rounds'),
    user: {
        toker_user: Storage.getBoolean('toker_user'),
        gender: Storage.getArray('toker_sex'),
        zanRate: Storage.getInteger('toker_zan_rate') / 100,
        focusRate: Storage.getInteger('toker_focus_rate') / 100,
        collectRate: Storage.getInteger('toker_collect_rate') / 100,
        ip: Storage.get('toker_user_ip').replace(/\，/g, ',').split(','),
    },
    comment: Storage.getBoolean('toker_comments') ? {
        commentRate: Storage.getInteger('toker_comment_rate') / 100,
        commentTypes: Storage.getArray('toker_comment_type'),
        commentAtNames: Storage.get('toker_comment_at_name').substring(1).split('@'),
        commentContents: Storage.get('toker_comment_content').split("\n\n"),
        commentImages: Storage.getArray('toker_comment_images'),
    } : null,
    commentUser: Storage.getBoolean('toker_comment_setting') ? {
        ip: Storage.get('toker_comment_setting_video_ip') ? Storage.get('toker_comment_setting_video_ip').replace(/\，/g, ',').split(',') : null,
        keywords: Storage.get('toker_comment_setting_keywords') ? Storage.get('toker_comment_setting_keywords').replace(/\，/g, ',').split(',') : null,
        gender: Storage.getArray('toker_comment_setting_sex'),
        minDay: Storage.getInteger('toker_comment_setting_min_day'),
        focusRate: Storage.getInteger('toker_comment_setting_focus_rate') / 100,
        privateRate: Storage.getInteger('toker_comment_setting_private_msg_rate') / 100,
        privateTypes: Storage.getArray('toker_comment_setting_private_msg_type'),
        privateImages: Storage.getArray('toker_comment_setting_private_msg_images'),
        privateMsgs: Storage.get('toker_comment_setting_private_msg').split("\n\n"),
        videoZanRate: Storage.getInteger('toker_comment_setting_video_zan_rate') / 100,
        videoCommentRate: Storage.getInteger('toker_comment_setting_video_comment_rate') / 100,
        videoCommentTypes: Storage.getArray('toker_comment_setting_video_comment_type'),
        videoCommentImages: Storage.getArray('toker_comment_setting_video_comment_images'),
        videoCommentAtNames: Storage.get('toker_comment_setting_video_at_name').substring(1).split('@'),
        videoCommentContents: Storage.get('toker_comment_setting_video_comment_content').split("\n\n"),
    } : null,
    backComment: Storage.getBoolean('toker_back_comment') ? {
        ip: Storage.get('toker_back_comment_ip') ? Storage.get('toker_back_comment_ip').replace(/\，/g, ',').split(',') : null,
        keywords: Storage.get('toker_back_comment_keywords') ? Storage.get('toker_back_comment_keywords').replace(/\，/g, ',').split(',') : null,
        gender: Storage.getArray('toker_back_comment_setting_sex'),
        minDay: Storage.getInteger('toker_back_comment_min_day'),
        type: Storage.getArray('toker_back_comment_type'),
        commentZanRate: Storage.getInteger('toker_back_comment_zan_rate') / 100,
        commentRate: Storage.getInteger('toker_back_comment_rate') / 100,
        comentImages: Storage.getArray('toker_back_comment_images'),
        comments: Storage.get('toker_back_comment_content').split("\n\n"),
        atUserNames: Storage.get('toker_back_comment_at_user').substring(1).split('@'),
    } : null,
}

let operatedVideoCount = 0;
task.log();
task.ensureAccessibility();
task.ensureInput();
while (true) {
    task.ensureAccessibility();
    try {
        task.log();
        Common.log('配置：', config);
        if (task.run(config)) {
            App.backApp();
            if (!task.clearCacheIfNeeded(config)) {
                task.restAndRelaunch(config);
            }
        }
    } catch (e) {
        let msg = (e && e.message) ? String(e.message) : String(e);
        if (msg.indexOf('Script exit') !== -1 || msg.indexOf('线程中断') !== -1) {
            throw e;
        }
        Common.log('异常处理：', e.message);
    }
}

