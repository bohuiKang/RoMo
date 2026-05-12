"use client";

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { TextStyle } from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import {
    Bold, Italic, Strikethrough,
    List, ListOrdered, Image as ImageIcon,
    Undo, Redo, Quote, Heading1, Heading2, Upload, Loader2
} from 'lucide-react'
import { cn } from "@/lib/utils/cn";
import { useRef, useState } from "react";
import { validateImageFile, compressImageWithFallback } from "@/lib/utils/imageUtils";
import { uploadNoticeImage } from "@/api/notice";

interface RichTextEditorProps {
    value: string
    onChange: (value: string) => void
    placeholder?: string
    maxLength?: number
    className?: string;
}

export default function RichTextEditor({ value, onChange, placeholder, maxLength = 2000000, className }: RichTextEditorProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    
    const editor = useEditor({
        extensions: [
            StarterKit,
            TextStyle,
            Color,
            Image.configure({
                inline: true,
                allowBase64: true,
            }),
            Placeholder.configure({
                placeholder: placeholder || '내용을 입력하세요...',
            }),
            CharacterCount.configure({
                limit: maxLength,
            }),
        ],
        content: value,
        onUpdate: ({ editor }) => {
            onChange(editor.getHTML())
        },
        editorProps: {
            attributes: {
                class: cn('prose prose-sm sm:prose-base max-w-none focus:outline-none min-h-[300px] px-4 py-3 border-t border-gray-200 text-b1 custom-scrollbar text-gray-800', className)
            }
        }
    })

    if (!editor) {
        return null
    }

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            setIsUploading(true);
            // 1. 이미지 검증
            const validation = await validateImageFile(file);
            if (!validation.valid) {
                alert(validation.error);
                return;
            }

            // 2. 이미지 압축 (용량 최적화)
            const compressedFile = await compressImageWithFallback(file);

            // 3. S3 업로드
            const response = await uploadNoticeImage(compressedFile);
            if (!response || !response.url) {
                throw new Error("이미지 업로드 응답을 받을 수 없습니다.");
            }
            
            // XSS 방지를 위한 URL 스킴 검증
            const safeUrl = response.url.trim();
            if (!safeUrl.startsWith("http://") && !safeUrl.startsWith("https://") && !safeUrl.startsWith("data:image/") && !safeUrl.startsWith("/")) {
                throw new Error("안전하지 않은 이미지 URL입니다.");
            }
            
            editor.chain().focus().setImage({ src: safeUrl }).run();
        } catch (error) {
            console.error("Image upload failed:", error);
            alert("이미지 업로드에 실패했습니다.");
        } finally {
            setIsUploading(false);
            // 입력 필드 초기화 (같은 파일 다시 선택 가능하게)
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const addImage = () => {
        // 파일 업로드 창 열기
        fileInputRef.current?.click();
    };

    const addImageUrl = () => {
        const url = window.prompt('이미지 URL을 입력하세요:');
        if (url) {
            editor.chain().focus().setImage({ src: url }).run();
        }
    }

    return (
        <div className="w-full border border-gray-200 rounded-xl overflow-hidden bg-white focus-within:border-primary focus-within:ring-0.5 focus-within:ring-primary transition-all">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-1 p-2 bg-gray-50 border-b border-gray-200">
                <button
                    onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                    className={cn(
                        "p-1.5 rounded hover:bg-gray-200 transition-colors",
                        editor.isActive('heading', { level: 1 }) ? 'bg-gray-200 text-primary' : 'text-gray-600'
                    )}
                    title="제목 1"
                    type="button"
                >
                    <Heading1 size={18} />
                </button>
                <button
                    onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                    className={cn(
                        "p-1.5 rounded hover:bg-gray-200 transition-colors",
                        editor.isActive('heading', { level: 2 }) ? 'bg-gray-200 text-primary' : 'text-gray-600'
                    )}
                    title="제목 2"
                    type="button"
                >
                    <Heading2 size={18} />
                </button>
                <div className="w-px h-5 bg-gray-300 mx-1" />
                
                <button
                    onClick={() => editor.chain().focus().toggleBold().run()}
                    className={cn(
                        "p-1.5 rounded hover:bg-gray-200 transition-colors",
                        editor.isActive('bold') ? 'bg-gray-200 text-primary' : 'text-gray-600'
                    )}
                    title="굵게"
                    type="button"
                >
                    <Bold size={18} />
                </button>
                <button
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                    className={cn(
                        "p-1.5 rounded hover:bg-gray-200 transition-colors",
                        editor.isActive('italic') ? 'bg-gray-200 text-primary' : 'text-gray-600'
                    )}
                    title="기울임"
                    type="button"
                >
                    <Italic size={18} />
                </button>
                <button
                    onClick={() => editor.chain().focus().toggleStrike().run()}
                    className={cn(
                        "p-1.5 rounded hover:bg-gray-200 transition-colors",
                        editor.isActive('strike') ? 'bg-gray-200 text-primary' : 'text-gray-600'
                    )}
                    title="취소선"
                    type="button"
                >
                    <Strikethrough size={18} />
                </button>
                
                <div className="w-px h-5 bg-gray-300 mx-1" />

                <button
                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                    className={cn(
                        "p-1.5 rounded hover:bg-gray-200 transition-colors",
                        editor.isActive('bulletList') ? 'bg-gray-200 text-primary' : 'text-gray-600'
                    )}
                    title="글머리 기호"
                    type="button"
                >
                    <List size={18} />
                </button>
                <button
                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                    className={cn(
                        "p-1.5 rounded hover:bg-gray-200 transition-colors",
                        editor.isActive('orderedList') ? 'bg-gray-200 text-primary' : 'text-gray-600'
                    )}
                    title="번호 매기기"
                    type="button"
                >
                    <ListOrdered size={18} />
                </button>
                <button
                    onClick={() => editor.chain().focus().toggleBlockquote().run()}
                    className={cn(
                        "p-1.5 rounded hover:bg-gray-200 transition-colors",
                        editor.isActive('blockquote') ? 'bg-gray-200 text-primary' : 'text-gray-600'
                    )}
                    title="인용구"
                    type="button"
                >
                    <Quote size={18} />
                </button>

                <div className="w-px h-5 bg-gray-300 mx-1" />

                <div className="flex gap-0.5">
                    <button
                        onClick={addImage}
                        disabled={isUploading}
                        className={cn(
                            "p-1.5 rounded hover:bg-gray-200 transition-colors text-gray-600",
                            isUploading && "animate-pulse"
                        )}
                        title={isUploading ? "업로드 중..." : "이미지 업로드"}
                        type="button"
                    >
                        {isUploading ? <Loader2 size={18} className="animate-spin" /> : <ImageIcon size={18} />}
                    </button>
                    <button
                        onClick={addImageUrl}
                        className="p-1.5 rounded hover:bg-gray-200 transition-colors text-gray-400"
                        title="이미지 URL 주소로 삽입"
                        type="button"
                    >
                        <Upload size={16} />
                    </button>
                </div>

                <div className="flex-1" />

                <button
                    onClick={() => editor.chain().focus().undo().run()}
                    disabled={!editor.can().undo()}
                    className="p-1.5 rounded hover:bg-gray-200 transition-colors text-gray-600 disabled:opacity-30 disabled:hover:bg-transparent"
                    title="되돌리기"
                    type="button"
                >
                    <Undo size={18} />
                </button>
                <button
                    onClick={() => editor.chain().focus().redo().run()}
                    disabled={!editor.can().redo()}
                    className="p-1.5 rounded hover:bg-gray-200 transition-colors text-gray-600 disabled:opacity-30 disabled:hover:bg-transparent"
                    title="다시실행"
                    type="button"
                >
                    <Redo size={18} />
                </button>
            </div>

            {/* Editor Area */}
            <div className="relative">
                {/* Hidden File Input */}
                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                />
                
                <EditorContent editor={editor} />
                <div className="absolute bottom-3 right-4 pointer-events-none">
                    <span className={cn(
                        "text-[12px] font-medium",
                        editor.storage.characterCount.characters() >= maxLength ? 'text-red-500' : 'text-gray-400'
                    )}>
                        {editor.storage.characterCount.characters().toLocaleString()} / {maxLength.toLocaleString()}
                    </span>
                </div>
            </div>
        </div>
    )
}
