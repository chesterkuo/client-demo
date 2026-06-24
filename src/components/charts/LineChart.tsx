'use client';

import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

interface LineChartProps {
  data: Array<{
    date: string;
    completed: number;
    failed: number;
    total: number;
  }>;
  height?: number;
}

export default function LineChart({ data, height = 300 }: LineChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // 初始化圖表
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current);
    }

    // 準備數據
    const dates = data.map((d) => d.date);
    const completedData = data.map((d) => d.completed);
    const failedData = data.map((d) => d.failed);
    const totalData = data.map((d) => d.total);

    // 配置圖表
    const option: echarts.EChartsOption = {
      title: {
        text: '執行趨勢（最近 7 天）',
        left: 'center',
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'cross',
        },
      },
      legend: {
        data: ['總執行數', '成功', '失敗'],
        bottom: 10,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '15%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: dates,
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
      },
      series: [
        {
          name: '總執行數',
          type: 'line',
          data: totalData,
          smooth: true,
          itemStyle: {
            color: '#3b82f6',
          },
        },
        {
          name: '成功',
          type: 'line',
          data: completedData,
          smooth: true,
          itemStyle: {
            color: '#10b981',
          },
        },
        {
          name: '失敗',
          type: 'line',
          data: failedData,
          smooth: true,
          itemStyle: {
            color: '#ef4444',
          },
        },
      ],
    };

    chartInstance.current.setOption(option);

    // 處理窗口大小變化
    const handleResize = () => {
      chartInstance.current?.resize();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [data]);

  // 清理
  useEffect(() => {
    return () => {
      chartInstance.current?.dispose();
    };
  }, []);

  return <div ref={chartRef} style={{ width: '100%', height: `${height}px` }} />;
}
