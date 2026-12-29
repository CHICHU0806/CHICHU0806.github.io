// Only series metadata lives here. Membership and reading order belong to each post.
export const series = {
    tools: {
        title: '开发工具',
        description: '先把写代码、编译、烧录和调试用的工具准备好。',
    },
    f407: {
        title: 'F407 开发板',
        description: '从大疆 C 板开始，接触 RoboMaster 电控开发。',
    },
    h723: {
        title: 'H723 开发板',
        description: '在达妙 MC02 上配置外设，完成电机控制与反馈接收。',
    },
    math: {
        title: '数学推导',
        description: '把机器人电控中用到的姿态解算和滤波方法从头推一遍。',
    },
    crtc: {
        title: 'CRTC 校赛',
        description: '面向重庆大学校赛新生的 STM32F103C8T6 入门教程。',
    },
}

export type SeriesId = keyof typeof series
export const seriesIds = Object.keys(series) as SeriesId[]
