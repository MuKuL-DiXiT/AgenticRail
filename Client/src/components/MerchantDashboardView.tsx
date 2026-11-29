import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Product } from '../types';
import { MarkdownDocument } from './MarkdownDocument';
import { MarkdownNotice } from './MarkdownNotice';
import { CourseCurriculumStudio } from './CourseCurriculumStudio';
import {
  Tag,
  Layers,
  BookOpen,
  Edit3,
  Trash2,
  Globe,
  EyeOff,
  Printer,
  X,
  Save,
  AlertCircle,
  FileText,
  DollarSign,
  Plus,
  Heading,
  Bold,
  Italic,
  List,
  Quote,
  SeparatorHorizontal,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Bookmark,
  Video,
  UploadCloud,
  Film
} from 'lucide-react';

export const MerchantDashboardView: React.FC = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  // Video Curriculum Studio State
  const [managingCurriculumProduct, setManagingCurriculumProduct] = useState<Product | null>(null);

  // Negotiation Policy State (Confidential to creator)
  const [policyMaxCap, setPolicyMaxCap] = useState<number>(15);
  const [policyStrategy, setPolicyStrategy] = useState<'FIRM' | 'BALANCED' | 'GENEROUS'>('BALANCED');
  const [policyNote, setPolicyNote] = useState<string>('');
  const [policyUpdating, setPolicyUpdating] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Content Viewer Modal State (Reader / PDF Print preview)
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [readerFontSize, setReaderFontSize] = useState<'normal' | 'large' | 'compact'>('normal');

  // Editor Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editCategory, setEditCategory] = useState('');
  const [editType, setEditType] = useState<'COURSE' | 'EBOOK' | 'TOOL' | 'OTHER'>('EBOOK');
  const [editContent, setEditContent] = useState('');
  const [editIsPublished, setEditIsPublished] = useState(false);
  const [editIsNegotiable, setEditIsNegotiable] = useState(true);
  const [editMaxDiscountCap, setEditMaxDiscountCap] = useState<number | ''>(15);
  const [editMinFloorPrice, setEditMinFloorPrice] = useState<number | ''>('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editorActiveTab, setEditorActiveTab] = useState<'write' | 'preview'>('write');

  // Video Files Selection & Direct Upload
  const [selectedModalVideos, setSelectedModalVideos] = useState<File[]>([]);
  const [uploadingDirectVideos, setUploadingDirectVideos] = useState<boolean>(false);

  // Quick Action State
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchCreatorCatalog = async () => {
    setLoading(true);
    try {
      const data = await api.getMerchantProducts();
      setProducts(data.products || []);
    } catch (err: any) {
      console.warn('Direct creator products fetch fallback:', err);
      try {
        const market = await api.getMarketplaceProducts();
        const merchantId = user?.merchantProfile?.id;
        if (merchantId) {
          setProducts(market.products.filter((p) => p.merchant?.id === merchantId));
        } else {
          setProducts(market.products);
        }
      } catch (e: any) {
        console.error('Failed to load creator catalog:', e);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchNegotiationPolicy = async () => {
    try {
      const res = await api.getCreatorNegotiationPolicy();
      if (res.policy) {
        if (res.policy.maxDiscountCap !== null) setPolicyMaxCap(Number(res.policy.maxDiscountCap));
        if (res.policy.negotiationStrategy) setPolicyStrategy(res.policy.negotiationStrategy as any);
      }
    } catch (e) {
      console.warn('Failed to fetch negotiation policy:', e);
    }
  };

  useEffect(() => {
    fetchCreatorCatalog();
    fetchNegotiationPolicy();

    const handleOpenUploader = () => {
      openNewCourseModal();
    };
    window.addEventListener('botbot_open_video_uploader', handleOpenUploader);
    return () => window.removeEventListener('botbot_open_video_uploader', handleOpenUploader);
  }, [user?.merchantProfile?.id]);

  // Update Confidential Negotiation Policy
  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setPolicyUpdating(true);
    setStatusMessage(null);
    try {
      const res = await api.updateCreatorNegotiationPolicy({
        maxDiscountCap: Number(policyMaxCap),
        negotiationStrategy: policyStrategy,
        negotiationRules: policyNote ? { note: policyNote } : undefined,
      });
      setStatusMessage(
        `**Confidential Policy Saved.** Max discount cap set to **${res.policy.maxDiscountCap}%** with **${res.policy.negotiationStrategy}** posture. Neither your floor price nor margin limits will be disclosed to buyer agents.`
      );
    } catch (err: any) {
      setStatusMessage(`Error updating negotiation policy: ${err.message}`);
    } finally {
      setPolicyUpdating(false);
    }
  };

  // Toggle Publish / Unpublish directly
  const handleTogglePublish = async (p: Product) => {
    setActionLoadingId(p.id);
    try {
      const targetState = !p.isPublished;
      await api.updateMerchantProduct(p.id, { isPublished: targetState });
      setStatusMessage(
        `Product "${p.title}" ${targetState ? 'published to marketplace.' : 'moved to private drafts.'}`
      );
      await fetchCreatorCatalog();
    } catch (err: any) {
      setStatusMessage(`Failed to update publish state: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Delete product with confirmation
  const handleDeleteProduct = async (p: Product) => {
    const confirmed = window.confirm(`Are you sure you want to delete "${p.title}"? This cannot be undone.`);
    if (!confirmed) return;

    setActionLoadingId(p.id);
    try {
      await api.deleteMerchantProduct(p.id);
      setStatusMessage(`Product "${p.title}" has been deleted.`);
      await fetchCreatorCatalog();
    } catch (err: any) {
      setStatusMessage(`Failed to delete product: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Open Edit Modal
  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setEditTitle(p.title);
    setEditDescription(p.description);
    setEditPrice(p.originalPrice || 0);
    setEditCategory(p.category);
    setEditType(p.type as any);
    setEditContent(p.content || '');
    setEditIsPublished(Boolean(p.isPublished));
    setEditIsNegotiable(p.isNegotiable !== false);
    setEditMaxDiscountCap(p.maxDiscountCap !== null && p.maxDiscountCap !== undefined ? Number(p.maxDiscountCap) : 15);
    setEditMinFloorPrice(p.minFloorPrice !== null && p.minFloorPrice !== undefined ? Number(p.minFloorPrice) : '');
    setEditError(null);
    setSelectedModalVideos([]);
    setEditorActiveTab('write');
  };

  // Open Create New Product Modal
  const openCreateModal = () => {
    const emptyProduct: Product = {
      id: '',
      title: '',
      description: '',
      category: 'Career Development',
      type: 'EBOOK',
      originalPrice: 499,
      discountPercentage: 0,
      discountAmount: 0,
      finalPrice: 499,
      isNegotiable: true,
      maxDiscountCap: 15,
      content: `# Title of Your Professional Book / Course\n\n---\n\n## Overview\nWrite a compelling overview of what the reader will achieve.\n\n<!-- pagebreak -->\n\n## Page 1: Key Foundations\nDeep dive into the core concepts with clear frameworks, structured bullet points, and practical takeaways.\n\n> [!NOTE]\n> Key principle: Always maintain direct personalized value.\n\n<!-- pagebreak -->\n\n## Page 2: Advanced Strategy\nStep-by-step walkthrough and implementation templates.\n`,
      isPublished: false,
    };
    setEditingProduct(emptyProduct);
    setEditTitle('');
    setEditDescription('');
    setEditPrice(499);
    setEditCategory('Career Development');
    setEditType('EBOOK');
    setEditContent(emptyProduct.content || '');
    setEditIsPublished(false);
    setEditIsNegotiable(true);
    setEditMaxDiscountCap(15);
    setEditMinFloorPrice('');
    setEditError(null);
    setSelectedModalVideos([]);
    setEditorActiveTab('write');
  };

  // Open New Video Course Creation Modal
  const openNewCourseModal = () => {
    const emptyCourse: Product = {
      id: '',
      title: '',
      description: '',
      category: 'Video Courses',
      type: 'COURSE',
      originalPrice: 799,
      discountPercentage: 0,
      discountAmount: 0,
      finalPrice: 799,
      isNegotiable: true,
      maxDiscountCap: 15,
      content: `# Course Curriculum Overview\n\nWelcome to this comprehensive video course.\n\nUse the Video Curriculum Studio to upload MP4/WebM video lectures (up to 100MB per file) directly to Cloudflare R2 object storage and create tests for certification.\n`,
      isPublished: true,
    };
    setEditingProduct(emptyCourse);
    setEditTitle('');
    setEditDescription('');
    setEditPrice(799);
    setEditCategory('Video Courses');
    setEditType('COURSE');
    setEditContent(emptyCourse.content || '');
    setEditIsPublished(true);
    setEditIsNegotiable(true);
    setEditMaxDiscountCap(15);
    setEditMinFloorPrice('');
    setEditError(null);
    setSelectedModalVideos([]);
    setEditorActiveTab('write');
  };

  // Video File Selection in Modal
  const handleModalVideoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setEditError(null);
    const validFiles: File[] = [];
    const maxSizeBytes = 100 * 1024 * 1024;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > maxSizeBytes) {
        setEditError(
          `File "${file.name}" exceeds 100 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB). Please select videos under 100 MB.`
        );
        return;
      }
      validFiles.push(file);
    }

    setSelectedModalVideos((prev) => [...prev, ...validFiles]);

    // If editTitle is empty, default it to the first video name
    if (!editTitle.trim() && validFiles.length > 0) {
      const cleanName = validFiles[0].name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
      setEditTitle(cleanName);
    }
  };

  // Direct banner video upload picker
  const handleDirectBannerVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    openNewCourseModal();
    handleModalVideoFileSelect(e);
  };

  // Save Edit Changes (Supports Direct Video Uploading to Cloudflare R2)
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    setEditSubmitting(true);
    setEditError(null);
    try {
      const payload: any = {
        title: editTitle,
        description: editDescription,
        type: editType,
        category: editCategory,
        basePrice: Number(editPrice),
        content: editContent,
        isPublished: editIsPublished,
        isNegotiable: Boolean(editIsNegotiable),
        maxDiscountCap: editMaxDiscountCap !== '' ? Number(editMaxDiscountCap) : null,
        minFloorPrice: editMinFloorPrice !== '' ? Number(editMinFloorPrice) : null,
      };

      let targetProduct = editingProduct;

      if (!editingProduct.id) {
        // Direct creation to support unlimited length without LLM argument JSON limits
        const res = await api.createMerchantProduct(payload);
        targetProduct = res.product;
        setStatusMessage(`**Publication Created.** "${editTitle}" created successfully.`);
      } else {
        await api.updateMerchantProduct(editingProduct.id, payload);
        setStatusMessage(`**Publication Updated.** "${editTitle}" updated successfully with negotiation policy.`);
      }

      // If video files were selected, upload them directly to Cloudflare R2!
      if (selectedModalVideos.length > 0 && targetProduct?.id) {
        setUploadingDirectVideos(true);
        setStatusMessage(`Uploading ${selectedModalVideos.length} video(s) to Cloudflare R2...`);
        try {
          const formData = new FormData();
          selectedModalVideos.forEach((f) => formData.append('videos', f));
          await api.uploadCourseVideos(targetProduct.id, formData);
          setStatusMessage(`Course created and ${selectedModalVideos.length} video(s) uploaded to Cloudflare R2.`);
        } catch (uploadErr: any) {
          console.error(uploadErr);
          setStatusMessage(`Course saved, but video upload failed: ${uploadErr.message}`);
        } finally {
          setUploadingDirectVideos(false);
        }
      }

      setEditingProduct(null);
      setSelectedModalVideos([]);
      await fetchCreatorCatalog();

      // If it's a course, immediately open the Video Curriculum Studio
      if (payload.type === 'COURSE' && targetProduct?.id) {
        setManagingCurriculumProduct(targetProduct);
      }
    } catch (err: any) {
      setEditError(err.message || 'Failed to save changes.');
    } finally {
      setEditSubmitting(false);
    }
  };

  // Helper to insert formatting into editor
  const insertFormatting = (prefix: string, suffix: string = '') => {
    const textarea = document.getElementById('content-editor-area') as HTMLTextAreaElement;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const sel = editContent.substring(start, end);
    const replacement = `${prefix}${sel || 'Text'}${suffix}`;
    const nextContent = editContent.substring(0, start) + replacement + editContent.substring(end);
    setEditContent(nextContent);
  };

  // Parse pages based on pagebreak delimiter or markdown headers
  const getParsedPages = (content: string | undefined | null) => {
    if (!content) return ['No content body available.'];
    if (content.includes('<!-- pagebreak -->')) {
      return content.split('<!-- pagebreak -->').map((p) => p.trim());
    }
    // Fallback: split by ## Page or ---
    if (content.includes('\n---\n')) {
      return content.split('\n---\n').map((p) => p.trim());
    }
    return [content];
  };

  const parsedPages = viewingProduct ? getParsedPages(viewingProduct.content) : [];

  // Print/Save as PDF
  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-8 font-sans">
      {/* Creator Studio Header with Blueprint Grid */}
      <div className="border border-[#E5E0D8] bg-[#F3EFE7] p-6 blueprint-card bg-grid-fine relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="text-xs font-mono font-medium text-[#DA7756] tracking-wider uppercase mb-1 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#DA7756]" />
              CREATOR STUDIO // PUBLISHING WORKSPACE
            </div>
            <h1 className="text-2xl font-semibold text-[#1F1E1D]">
              {user?.merchantProfile?.storeName || 'My Creator Studio'}
            </h1>
            <p className="text-xs text-[#57534E] mt-1 max-w-2xl">
              Author longform digital courses & multi-page eBooks. Format professional chapters with bold headings, callout blocks, page breaks, and instant PDF rendering.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={openNewCourseModal}
              className="px-4 py-2 bg-[#DA7756] hover:bg-[#C86543] text-white font-mono text-xs uppercase flex items-center gap-1.5 transition font-semibold shadow-sm border border-[#1F1E1D]"
              title="Create a new video course and upload videos to Cloudflare R2"
            >
              <Video className="w-3.5 h-3.5" />
              <span>New Video Course (R2)</span>
            </button>

            <button
              onClick={openCreateModal}
              className="px-4 py-2 bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono text-xs uppercase flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5 text-[#DA7756]" />
              <span>Author New Work</span>
            </button>

            <div className="border border-[#E5E0D8] bg-white px-3.5 py-1.5">
              <div className="text-[9px] font-mono text-[#78716C] uppercase font-medium">Total Titles</div>
              <div className="text-base font-semibold text-[#DA7756]">{products.length}</div>
            </div>
            <div className="border border-[#E5E0D8] bg-white px-3.5 py-1.5">
              <div className="text-[9px] font-mono text-[#78716C] uppercase font-medium">Published</div>
              <div className="text-base font-semibold text-[#2B7A3D]">
                {products.filter((p) => p.isPublished).length}
              </div>
            </div>
            <div className="border border-[#E5E0D8] bg-white px-3.5 py-1.5">
              <div className="text-[9px] font-mono text-[#78716C] uppercase font-medium">Drafts</div>
              <div className="text-base font-semibold text-[#A67C00]">
                {products.filter((p) => !p.isPublished).length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {statusMessage && (
        <MarkdownNotice
          content={statusMessage}
          type={statusMessage.toLowerCase().startsWith('error') ? 'error' : 'success'}
          onDismiss={() => setStatusMessage(null)}
        />
      )}

      {/* Cloudflare R2 Video Courses Highlight Card with Blueprint Grid */}
      <div className="border border-[#E5E0D8] bg-[#FDFBF7] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 blueprint-card bg-grid-fine relative overflow-hidden">
        <div className="flex items-start gap-3.5 relative z-10">
          <div className="p-2.5 bg-[#DA7756]/10 border border-[#F3C4B3] text-[#DA7756] mt-0.5">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#1F1E1D] uppercase font-mono tracking-wide">
                Video Courses Powered by Cloudflare R2
              </h3>
              <span className="text-[9px] font-mono bg-[#EBF7EE] text-[#2B7A3D] border border-[#B7E4BE] px-1.5 py-0.5 uppercase font-medium">
                100 MB Limit / Video
              </span>
              <span className="text-[9px] font-mono bg-[#FDF2EE] text-[#DA7756] border border-[#F3C4B3] px-1.5 py-0.5 uppercase font-medium">
                Zero Egress CDN
              </span>
            </div>
            <p className="text-xs text-[#57534E] mt-1 max-w-2xl">
              Host Udemy-style video courses with playlists, single or bulk video uploads, automatic timestamp tracking, in-between or final tests, and verified completion certificates issued when ≥90% watched.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <label className="px-4 py-2.5 bg-[#DA7756] hover:bg-[#C86543] text-white font-mono text-xs uppercase flex items-center gap-2 font-medium whitespace-nowrap transition border border-[#1F1E1D] shadow-sm cursor-pointer">
            <UploadCloud className="w-4 h-4" />
            <span>Select Videos to Upload (R2)</span>
            <input
              type="file"
              multiple
              accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/ogg"
              onChange={handleDirectBannerVideoUpload}
              className="hidden"
            />
          </label>
          <button
            onClick={openNewCourseModal}
            className="px-4 py-2.5 bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono text-xs uppercase flex items-center gap-2 font-medium whitespace-nowrap transition border border-[#1F1E1D] shadow-sm"
          >
            <span>Create Course Title</span>
          </button>
        </div>
      </div>

      {/* Main Catalog Table with Publishing Controls */}
      <div className="border border-[#E5E0D8] bg-white p-6 blueprint-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-[#E5E0D8] pb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#DA7756]" />
            <h2 className="text-sm font-semibold text-[#1F1E1D] tracking-wide">
              Creator Catalog & Publications
            </h2>
          </div>
          <div className="text-[11px] font-mono text-[#78716C]">
            Manual formatting & AI Copilot prompts both update this platform catalog
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center font-mono text-xs text-[#78716C]">
            Refreshing creator catalog...
          </div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center border border-dashed border-[#E5E0D8]">
            <p className="text-xs text-[#78716C] mb-3">
              No publications found. Click 'Author New Work' or ask the AI Copilot to write a 10-page eBook!
            </p>
            <button
              onClick={openCreateModal}
              className="px-4 py-2 bg-[#1F1E1D] text-white font-mono text-xs uppercase inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Your First Title</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-[#E5E0D8]">
              <thead className="bg-[#F3EFE7] border-b border-[#E5E0D8] text-[#57534E] uppercase font-mono text-[10px]">
                <tr>
                  <th className="p-3">Title & Material</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Base Price</th>
                  <th className="p-3">Negotiation Policy</th>
                  <th className="p-3">Sales</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8]">
                {products.map((p) => {
                  const isLoading = actionLoadingId === p.id;
                  const itemCap = p.maxDiscountCap !== null && p.maxDiscountCap !== undefined ? p.maxDiscountCap : policyMaxCap;
                  return (
                    <tr key={p.id} className="hover:bg-[#FAF8F5] transition">
                      <td className="p-3">
                        <div className="font-semibold text-[#1F1E1D]">{p.title}</div>
                        <div className="text-[11px] text-[#78716C] mt-0.5 line-clamp-1 max-w-sm">
                          {p.description}
                        </div>
                        {p.hasContent ? (
                          <span className="inline-block mt-1 text-[9px] font-mono text-[#2B7A3D] bg-[#EBF7EE] border border-[#B7E4BE] px-1 py-0.5 uppercase">
                            Manuscript Attached
                          </span>
                        ) : (
                          <span className="inline-block mt-1 text-[9px] font-mono text-[#A67C00] bg-[#FFF9E6] border border-[#FBE08A] px-1 py-0.5 uppercase">
                            Draft Outline Only
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-mono">
                        {p.type === 'COURSE' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-[#FDF2EE] text-[#DA7756] border border-[#F3C4B3] px-1.5 py-0.5 font-bold">
                            <Video className="w-3 h-3" />
                            COURSE (R2)
                          </span>
                        ) : (
                          <span className="text-[#DA7756] font-medium">[{p.type}]</span>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`text-[10px] font-mono font-medium px-2 py-0.5 border ${
                            p.isPublished
                              ? 'bg-[#EBF7EE] text-[#2B7A3D] border-[#B7E4BE]'
                              : 'bg-[#FFF9E6] text-[#A67C00] border-[#FBE08A]'
                          }`}
                        >
                          {p.isPublished ? 'PUBLISHED' : 'DRAFT'}
                        </span>
                      </td>
                      <td className="p-3 text-[#57534E]">{p.category}</td>
                      <td className="p-3 text-[#1F1E1D] font-mono font-medium">₹{p.originalPrice}</td>
                      <td className="p-3 font-mono text-[10px]">
                        {p.isNegotiable !== false ? (
                          <span className="text-[#2B7A3D] bg-[#EBF7EE] border border-[#B7E4BE] px-1.5 py-0.5 whitespace-nowrap">
                            AGENT READY // CAP {itemCap}%
                          </span>
                        ) : (
                          <span className="text-[#78716C] bg-[#F3EFE7] border border-[#E5E0D8] px-1.5 py-0.5 whitespace-nowrap">
                            FIXED BASE ONLY
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-mono text-[#57534E]">{p.salesCount ?? 0}</td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Manage Video Playlist & Tests if Course */}
                          {p.type === 'COURSE' && (
                            <button
                              onClick={() => setManagingCurriculumProduct(p)}
                              title="Upload Videos, Manage Playlist & Configure Tests (Cloudflare R2, 100MB max per video)"
                              className="px-2.5 py-1 text-white bg-[#DA7756] hover:bg-[#C86543] border border-[#1F1E1D] transition flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase shadow-sm whitespace-nowrap"
                            >
                              <UploadCloud className="w-3.5 h-3.5" />
                              <span>Upload Videos (R2)</span>
                            </button>
                          )}

                          {/* View Course / eBook Reader */}
                          <button
                            onClick={() => {
                              setViewingProduct(p);
                              setCurrentPageIndex(0);
                            }}
                            title="Open Professional Book / Course Reader"
                            className="p-1.5 text-[#57534E] hover:text-[#1F1E1D] hover:bg-[#EAE4D8] border border-[#E5E0D8] transition"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit Details, Pricing & Content */}
                          <button
                            onClick={() => openEditModal(p)}
                            title="Edit Details, Pricing & Chapters"
                            className="p-1.5 text-[#DA7756] hover:text-white hover:bg-[#DA7756] border border-[#E5E0D8] transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Publish / Unpublish Toggle */}
                          <button
                            onClick={() => handleTogglePublish(p)}
                            disabled={isLoading}
                            title={p.isPublished ? 'Move to Private Draft' : 'Publish to Public Marketplace'}
                            className={`p-1.5 border border-[#E5E0D8] transition ${
                              p.isPublished
                                ? 'text-[#78716C] hover:text-[#A67C00] hover:bg-[#FFF9E6]'
                                : 'text-[#2B7A3D] hover:text-white hover:bg-[#2B7A3D]'
                            }`}
                          >
                            {p.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                          </button>

                          {/* Delete Product */}
                          <button
                            onClick={() => handleDeleteProduct(p)}
                            disabled={isLoading}
                            title="Delete Publication"
                            className="p-1.5 text-[#DC2626] hover:text-white hover:bg-[#DC2626] border border-[#E5E0D8] transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confidential Negotiation & Pricing Policy */}
      <div className="border border-[#E5E0D8] bg-white p-6 blueprint-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 border-b border-[#E5E0D8] pb-3">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#DA7756]" />
            <h2 className="text-sm font-semibold text-[#1F1E1D] tracking-wide">
              Confidential Negotiation & Pricing Policy
            </h2>
            <span className="text-[10px] font-mono font-medium bg-[#FDF2EE] text-[#DA7756] border border-[#F3C4B3] px-1.5 py-0.5 uppercase">
              ZERO DATA LEAKAGE
            </span>
          </div>
          <div className="text-[10px] font-mono text-[#78716C]">
            These bounds are never disclosed to buyers or competing creators
          </div>
        </div>

        <p className="text-xs text-[#57534E] mb-5 font-sans leading-relaxed">
          Discounts are governed through bilateral AI negotiations between Buyer agents and your Creator agent. Set your store-wide maximum discount cap and strategic posture. Your agent will negotiate on your behalf to protect margins while closing deals.
        </p>

        <form onSubmit={handleSavePolicy} className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
              Confidential Max Discount Cap (%) *
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="60"
                required
                value={policyMaxCap}
                onChange={(e) => setPolicyMaxCap(Number(e.target.value))}
                className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#1F1E1D]"
              />
              <span className="text-xs font-mono text-[#78716C]">%</span>
            </div>
            <p className="text-[10px] text-[#A8A29E] font-mono mt-1">
              Your agent will never agree to discounts higher than this cap.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
              Negotiation Posture & Concession Rate *
            </label>
            <select
              value={policyStrategy}
              onChange={(e: any) => setPolicyStrategy(e.target.value)}
              className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#1F1E1D]"
            >
              <option value="FIRM">FIRM (Slow concessions, strictly defends margin)</option>
              <option value="BALANCED">BALANCED (Pragmatic compromise across rounds)</option>
              <option value="GENEROUS">GENEROUS (Higher concession rate to maximize volume)</option>
            </select>
            <p className="text-[10px] text-[#A8A29E] font-mono mt-1">
              Governs how aggressively your agent counters buyer opening offers.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
              Internal Policy Guidance (Optional)
            </label>
            <input
              type="text"
              value={policyNote}
              onChange={(e) => setPolicyNote(e.target.value)}
              placeholder="e.g. Hold firm on new releases; concede up to cap on older titles"
              className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs text-[#1F1E1D] placeholder-[#A8A29E]"
            />
            <p className="text-[10px] text-[#A8A29E] font-mono mt-1">
              Guidelines passed to your Creator Agent copilot.
            </p>
          </div>

          <div className="sm:col-span-3 flex justify-end pt-2 border-t border-[#E5E0D8]">
            <button
              type="submit"
              disabled={policyUpdating}
              className="bg-[#1F1E1D] hover:bg-[#33312E] disabled:bg-[#78716C] text-white font-mono font-medium text-xs uppercase px-5 py-2.5 border border-[#1F1E1D] transition"
            >
              {policyUpdating ? 'SAVING POLICY...' : 'UPDATE CONFIDENTIAL POLICY'}
            </button>
          </div>
        </form>
      </div>

      {/* ================= MODAL 1: PROFESSIONAL READER WITH PAGE NAVIGATION & PDF EXPORT ================= */}
      {viewingProduct && (
        <div className="fixed inset-0 z-50 bg-[#141413]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl">
            {/* Reader Header */}
            <div className="border-b border-[#E5E0D8] bg-[#F3EFE7] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-[#DA7756]" />
                <div>
                  <h3 className="font-semibold text-sm text-[#1F1E1D]">{viewingProduct.title}</h3>
                  <div className="text-[11px] font-mono text-[#78716C] uppercase flex items-center gap-2">
                    <span>Format: {viewingProduct.type}</span>
                    <span>•</span>
                    <span>Status: {viewingProduct.isPublished ? 'Published' : 'Draft'}</span>
                    <span>•</span>
                    <span>Price: ₹{viewingProduct.originalPrice}</span>
                  </div>
                </div>
              </div>

              {/* Reader Controls */}
              <div className="flex items-center gap-2">
                {/* Font Size Selector */}
                <div className="hidden sm:flex items-center border border-[#E5E0D8] bg-white text-[10px] font-mono">
                  <button
                    onClick={() => setReaderFontSize('compact')}
                    className={`px-2 py-1 ${readerFontSize === 'compact' ? 'bg-[#1F1E1D] text-white' : 'text-[#78716C]'}`}
                  >
                    A-
                  </button>
                  <button
                    onClick={() => setReaderFontSize('normal')}
                    className={`px-2 py-1 ${readerFontSize === 'normal' ? 'bg-[#1F1E1D] text-white' : 'text-[#78716C]'}`}
                  >
                    A
                  </button>
                  <button
                    onClick={() => setReaderFontSize('large')}
                    className={`px-2 py-1 ${readerFontSize === 'large' ? 'bg-[#1F1E1D] text-white' : 'text-[#78716C]'}`}
                  >
                    A+
                  </button>
                </div>

                {/* Print/Save as PDF */}
                <button
                  onClick={handlePrintPdf}
                  title="Export / Print as PDF"
                  className="px-3 py-1.5 bg-white border border-[#E5E0D8] hover:bg-[#EAE4D8] font-mono text-xs text-[#1F1E1D] flex items-center gap-1.5 transition"
                >
                  <Printer className="w-3.5 h-3.5 text-[#DA7756]" />
                  <span>PDF / Print</span>
                </button>

                <button
                  onClick={() => setViewingProduct(null)}
                  className="p-1.5 border border-[#E5E0D8] bg-white text-[#78716C] hover:text-[#1F1E1D] hover:bg-[#EAE4D8] transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Pagination Banner (if multi-page) */}
            {parsedPages.length > 1 && (
              <div className="border-b border-[#E5E0D8] bg-[#FAF8F5] px-6 py-2.5 flex items-center justify-between text-xs font-mono text-[#57534E]">
                <div className="flex items-center gap-2">
                  <Bookmark className="w-3.5 h-3.5 text-[#DA7756]" />
                  <span>
                    Page {currentPageIndex + 1} of {parsedPages.length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={currentPageIndex === 0}
                    onClick={() => setCurrentPageIndex((prev) => Math.max(0, prev - 1))}
                    className="p-1 border border-[#E5E0D8] bg-white disabled:opacity-30 hover:bg-[#EAE4D8]"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    disabled={currentPageIndex >= parsedPages.length - 1}
                    onClick={() => setCurrentPageIndex((prev) => Math.min(parsedPages.length - 1, prev + 1))}
                    className="p-1 border border-[#E5E0D8] bg-white disabled:opacity-30 hover:bg-[#EAE4D8]"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Reading Document Body (styled with rich typography and real markdown) */}
            <div
              className={`p-6 sm:p-10 overflow-y-auto flex-1 bg-[#FAF8F5] print:p-0 print:bg-white ${
                readerFontSize === 'large'
                  ? 'text-base leading-relaxed'
                  : readerFontSize === 'compact'
                  ? 'text-xs leading-normal'
                  : 'text-sm leading-relaxed'
              }`}
            >
              {viewingProduct.content ? (
                <div className="max-w-3xl mx-auto">
                  <MarkdownDocument
                    content={parsedPages[currentPageIndex]}
                    showAllPagesWithBreaks={false}
                  />
                </div>
              ) : (
                <div className="p-12 text-center border border-dashed border-[#E5E0D8]">
                  <p className="font-mono text-xs text-[#78716C]">
                    No digital content body has been written for this product yet.
                  </p>
                  <button
                    onClick={() => {
                      const p = viewingProduct;
                      setViewingProduct(null);
                      openEditModal(p);
                    }}
                    className="mt-3 px-3 py-1.5 bg-[#1F1E1D] text-white text-xs font-mono uppercase"
                  >
                    Edit & Add Content
                  </button>
                </div>
              )}
            </div>

            {/* Reader Footer */}
            <div className="border-t border-[#E5E0D8] bg-[#F3EFE7] p-3 flex items-center justify-between text-[11px] font-mono text-[#78716C]">
              <span>BotBot Reader // Standard Google Docs & Book Layout</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const p = viewingProduct;
                    setViewingProduct(null);
                    openEditModal(p);
                  }}
                  className="px-3 py-1 bg-white border border-[#E5E0D8] hover:bg-[#EAE4D8] uppercase text-xs"
                >
                  Edit This Work
                </button>
                <button
                  onClick={() => setViewingProduct(null)}
                  className="px-4 py-1 bg-[#1F1E1D] text-white uppercase text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: PROFESSIONAL BOOK & COURSE AUTHORING STUDIO ================= */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-[#141413]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E0D8] w-full max-w-4xl max-h-[94vh] flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="border-b border-[#E5E0D8] bg-[#F3EFE7] p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Edit3 className="w-4 h-4 text-[#DA7756]" />
                <h3 className="font-semibold text-sm text-[#1F1E1D]">
                  {editingProduct.id ? 'Edit Publication & Pricing' : 'Author New Professional Work'}
                </h3>
              </div>
              <button
                onClick={() => setEditingProduct(null)}
                className="p-1 border border-[#E5E0D8] bg-white text-[#78716C] hover:text-[#1F1E1D] hover:bg-[#EAE4D8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-3 bg-[#FDF2EE] border-b border-[#F3C4B3] text-xs font-mono text-[#C86543] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            {/* Modal Edit Form */}
            <form onSubmit={handleSaveEdit} className="p-6 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Title */}
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Book / Course Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="e.g. Mastering Referral Networks: Land Jobs Through Targeted Outreach"
                    className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs text-[#1F1E1D]"
                  />
                </div>

                {/* Price */}
                <div>
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Base Price (INR ₹) *
                  </label>
                  <div className="relative">
                    <DollarSign className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#78716C]" />
                    <input
                      type="number"
                      required
                      min="0"
                      value={editPrice}
                      onChange={(e) => setEditPrice(Number(e.target.value))}
                      className="w-full pl-8 bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#1F1E1D]"
                    />
                  </div>
                </div>

                {/* Format / Type */}
                <div>
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Format
                  </label>
                  <select
                    value={editType}
                    onChange={(e: any) => setEditType(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#1F1E1D]"
                  >
                    <option value="EBOOK">EBOOK (Multi-page Book)</option>
                    <option value="COURSE">COURSE (Modules & Lessons)</option>
                    <option value="TOOL">TOOL / RESOURCE</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>

                {/* Category */}
                <div>
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Category *
                  </label>
                  <input
                    type="text"
                    required
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    placeholder="Career Development"
                    className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs text-[#1F1E1D]"
                  />
                </div>

                {/* Publish State */}
                <div>
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Publication Status
                  </label>
                  <select
                    value={editIsPublished ? 'true' : 'false'}
                    onChange={(e) => setEditIsPublished(e.target.value === 'true')}
                    className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs font-mono text-[#1F1E1D]"
                  >
                    <option value="true">PUBLISHED (Live on Marketplace)</option>
                    <option value="false">DRAFT (Private Creator Studio)</option>
                  </select>
                </div>

                {/* Bilateral Negotiation Item Constraints */}
                <div className="sm:col-span-3 border border-[#E5E0D8] bg-[#FAF8F5] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono font-medium text-[#1F1E1D] uppercase">
                      Bilateral AI Negotiation Rules (Confidential to Item)
                    </span>
                    <label className="flex items-center gap-2 cursor-pointer font-mono text-xs">
                      <input
                        type="checkbox"
                        checked={editIsNegotiable}
                        onChange={(e) => setEditIsNegotiable(e.target.checked)}
                        className="accent-[#DA7756]"
                      />
                      <span className="text-[#1F1E1D]">Allow Buyer Agents to Negotiate</span>
                    </label>
                  </div>

                  {editIsNegotiable && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2 pt-2 border-t border-[#E5E0D8]">
                      <div>
                        <label className="block text-[10px] font-mono text-[#78716C] uppercase mb-1">
                          Item Confidential Max Discount Cap (%)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="60"
                          value={editMaxDiscountCap}
                          onChange={(e) => setEditMaxDiscountCap(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="e.g. 15"
                          className="w-full bg-white border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-1.5 text-xs font-mono text-[#1F1E1D]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono text-[#78716C] uppercase mb-1">
                          Item Absolute Price Floor (₹ INR, Optional)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editMinFloorPrice}
                          onChange={(e) => setEditMinFloorPrice(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="e.g. 450"
                          className="w-full bg-white border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-1.5 text-xs font-mono text-[#1F1E1D]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Video Course Cloudflare R2 Upload Banner & Direct File Picker */}
                {editType === 'COURSE' && (
                  <div className="sm:col-span-3 border-2 border-[#DA7756] bg-[#FDF2EE] p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#DA7756] uppercase">
                          <Video className="w-4 h-4" />
                          <span>CLOUDFLARE R2 VIDEO COURSE // 100 MB PER LESSON UPLOAD LIMIT</span>
                        </div>
                        <p className="text-xs text-[#57534E] mt-1">
                          Upload video lectures (MP4, WebM, MOV, MKV up to 100 MB each) directly to Cloudflare R2 object storage.
                        </p>
                      </div>

                      {editingProduct.id && (
                        <button
                          type="button"
                          onClick={() => {
                            const p = editingProduct;
                            setEditingProduct(null);
                            setManagingCurriculumProduct(p);
                          }}
                          className="px-4 py-2 bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono text-xs uppercase font-medium flex items-center gap-2 whitespace-nowrap shadow-sm border border-[#1F1E1D]"
                        >
                          <Film className="w-4 h-4 text-[#DA7756]" />
                          <span>Open Playlist Studio</span>
                        </button>
                      )}
                    </div>

                    {/* Active File Upload Dropzone */}
                    <div className="border-2 border-dashed border-[#DA7756] bg-white p-6 text-center">
                      <UploadCloud className="w-9 h-9 text-[#DA7756] mx-auto mb-2" />
                      <h4 className="font-mono text-xs uppercase font-bold text-[#1F1E1D] mb-1">
                        Select Video Lessons to Upload (Single or Bulk)
                      </h4>
                      <p className="text-[11px] font-mono text-[#78716C] mb-4">
                        Max <strong className="text-[#DA7756]">100 MB</strong> per video file. Direct S3 rail to Cloudflare R2 bucket.
                      </p>

                      <label className="inline-flex items-center gap-2 bg-[#DA7756] hover:bg-[#C86543] text-white font-mono text-xs uppercase px-6 py-2.5 cursor-pointer border border-[#1F1E1D] transition shadow-md font-semibold">
                        <UploadCloud className="w-4 h-4" />
                        <span>{uploadingDirectVideos ? 'UPLOADING TO R2...' : 'CHOOSE VIDEO FILES (MP4, WEBM, MOV)'}</span>
                        <input
                          type="file"
                          multiple
                          accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/ogg"
                          onChange={handleModalVideoFileSelect}
                          disabled={uploadingDirectVideos}
                          className="hidden"
                        />
                      </label>

                      {selectedModalVideos.length > 0 && (
                        <div className="mt-4 border border-[#E5E0D8] bg-[#FAF8F5] p-3 text-left">
                          <div className="text-[10px] font-mono uppercase font-bold text-[#1F1E1D] mb-2 flex items-center justify-between">
                            <span>Selected Videos ({selectedModalVideos.length} Files):</span>
                            <span className="text-[#2B7A3D]">Ready to Upload on Save</span>
                          </div>
                          <ul className="space-y-1 max-h-36 overflow-y-auto text-xs font-mono">
                            {selectedModalVideos.map((f, i) => (
                              <li key={i} className="flex items-center justify-between py-1 border-b border-[#E5E0D8] text-[11px]">
                                <span className="truncate max-w-sm text-[#1F1E1D] font-medium">{f.name}</span>
                                <span className="text-[#78716C]">{(f.size / (1024 * 1024)).toFixed(1)} MB</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Public Description */}
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-mono text-[#78716C] uppercase mb-1">
                    Public Marketing Description *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Short description displayed to potential buyers on the marketplace..."
                    className="w-full bg-[#FAF8F5] border border-[#E5E0D8] focus:border-[#DA7756] focus:outline-none p-2 text-xs text-[#1F1E1D]"
                  />
                </div>

                {/* Rich Authoring Suite Toolbar & Markdown Workspace */}
                <div className="sm:col-span-3 border border-[#E5E0D8] bg-[#FDFBF7]">
                  {/* Toolbar */}
                  <div className="border-b border-[#E5E0D8] bg-[#F3EFE7] p-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="font-mono text-[10px] text-[#78716C] uppercase mr-1">Format:</span>
                      <button
                        type="button"
                        onClick={() => insertFormatting('## ')}
                        title="Heading"
                        className="p-1.5 bg-white border border-[#E5E0D8] hover:bg-[#EAE4D8] font-bold text-xs"
                      >
                        <Heading className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('**', '**')}
                        title="Bold"
                        className="p-1.5 bg-white border border-[#E5E0D8] hover:bg-[#EAE4D8] font-bold text-xs"
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('*', '*')}
                        title="Italic"
                        className="p-1.5 bg-white border border-[#E5E0D8] hover:bg-[#EAE4D8] text-xs"
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('- ')}
                        title="List Item"
                        className="p-1.5 bg-white border border-[#E5E0D8] hover:bg-[#EAE4D8] text-xs"
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('> [!NOTE]\n> ')}
                        title="Note Callout Box"
                        className="p-1.5 bg-white border border-[#E5E0D8] hover:bg-[#EAE4D8] text-xs"
                      >
                        <Quote className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormatting('\n\n<!-- pagebreak -->\n\n## ')}
                        title="Insert Page Break (Delimiter for PDF & Reader pagination)"
                        className="px-2 py-1 bg-[#1F1E1D] text-white hover:bg-[#33312E] font-mono text-[10px] flex items-center gap-1 uppercase"
                      >
                        <SeparatorHorizontal className="w-3 h-3 text-[#DA7756]" />
                        <span>Insert Page Break</span>
                      </button>
                    </div>

                    {/* View Mode Toggle */}
                    <div className="flex items-center border border-[#E5E0D8] bg-white font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() => setEditorActiveTab('write')}
                        className={`px-3 py-1 ${editorActiveTab === 'write' ? 'bg-[#1F1E1D] text-white' : 'text-[#78716C]'}`}
                      >
                        Write
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorActiveTab('preview')}
                        className={`px-3 py-1 ${editorActiveTab === 'preview' ? 'bg-[#1F1E1D] text-white' : 'text-[#78716C]'}`}
                      >
                        Live Preview
                      </button>
                    </div>
                  </div>

                  {/* Editor Content Area */}
                  {editorActiveTab === 'write' ? (
                    <textarea
                      id="content-editor-area"
                      rows={14}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="# Book Title&#10;&#10;## Page 1&#10;Write comprehensive chapter material...&#10;&#10;<!-- pagebreak -->&#10;&#10;## Page 2&#10;Continue writing..."
                      className="w-full bg-[#FAF8F5] p-4 text-xs font-mono text-[#1F1E1D] focus:outline-none min-h-[350px]"
                    />
                  ) : (
                    <div className="p-6 bg-[#FAF8F5] min-h-[350px] overflow-y-auto max-h-[500px]">
                      {editContent ? (
                        <MarkdownDocument
                          content={editContent}
                          showAllPagesWithBreaks={true}
                        />
                      ) : (
                        <div className="p-8 text-center text-xs font-mono text-[#78716C]">
                          No content written yet. Switch to Write to compose your document.
                        </div>
                      )}
                    </div>
                  )}

                  <div className="border-t border-[#E5E0D8] bg-[#F3EFE7] px-4 py-2 flex items-center justify-between text-[10px] font-mono text-[#78716C]">
                    <span>Standard delimiter: &lt;!-- pagebreak --&gt; marks separate book pages</span>
                    <span>{editContent.length} characters • {getParsedPages(editContent).length} pages</span>
                  </div>
                </div>
              </div>

              {/* Form Footer Actions */}
              <div className="border-t border-[#E5E0D8] pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 border border-[#E5E0D8] bg-[#F3EFE7] hover:bg-[#EAE4D8] font-mono text-xs uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-5 py-2 bg-[#1F1E1D] hover:bg-[#33312E] text-white font-mono text-xs uppercase flex items-center gap-1.5 transition"
                >
                  <Save className="w-3.5 h-3.5 text-[#DA7756]" />
                  <span>{editSubmitting ? 'Saving...' : 'Save & Update Publication'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 3: VIDEO PLAYLIST & TESTS CURRICULUM STUDIO ================= */}
      {managingCurriculumProduct && (
        <CourseCurriculumStudio
          productId={managingCurriculumProduct.id}
          productTitle={managingCurriculumProduct.title}
          onClose={() => setManagingCurriculumProduct(null)}
        />
      )}
    </div>
  );
};