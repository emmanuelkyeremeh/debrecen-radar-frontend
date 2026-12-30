import React from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
const heading=({children})=><h4>{children}</h4>;
const components={
 h1:heading,h2:heading,h3:heading,
 a:({href,children})=><a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
 img:()=>null,
 table:({children})=><div className="assistant-table"><table>{children}</table></div>
};
export default function AssistantMessage({text,hideTables=false}){
 return <div className="assistant-markdown"><Markdown remarkPlugins={[remarkGfm]} skipHtml components={hideTables?{...components,table:()=>null}:components}>{String(text||'')}</Markdown></div>;
}
