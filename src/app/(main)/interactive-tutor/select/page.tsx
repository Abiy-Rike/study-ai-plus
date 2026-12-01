"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { getKnowledgeBaseItems, type KnowledgeBaseItem, getKnowledgeBaseItemById } from '@/lib/knowledge-base-store';
import { setActiveDynamicTutorSession } from '@/lib/session-store';
import { startDynamicTutorSession } from '@/app/actions';
import { useToast } from "@/hooks/use-toast";
import { GraduationCap, Loader2, AlertTriangle, FileText, Image as ImageIcon, Mic, Sparkles, BookOpen } from 'lucide-react';
import { format } from 'date-fns';
import { generateUUID } from '@/lib/db';

const ClientAuthGuard = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!localStorage.getItem('isLoggedIn')) {
        router.push('/login');
      } else {
        setIsVerified(true);
      }
    }
  }, [router]);

  if (!isVerified) {
    return null; 
  }
  return <>{children}</>;
};

export default function SelectDynamicTutorContentPage() {
  const [kbItems, setKbItems] = useState<KnowledgeBaseItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingItemId, setProcessingItemId] = useState<string | null>(null);
  const [isStartingCustom, setIsStartingCustom] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  // Custom Topic state (Feature 7 Workflow)
  const [customSubject, setCustomSubject] = useState("Biology");
  const [customTopic, setCustomTopic] = useState("");
  const [customLevel, setCustomLevel] = useState("high_school_senior");
  const [customDifficulty, setCustomDifficulty] = useState("intermediate");

  useEffect(() => {
    getKnowledgeBaseItems().then(setKbItems).catch(console.error).finally(() => setIsLoading(false));
  }, []);

  const handleStartCustomTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTopic.trim()) {
      toast({ title: "Topic required", description: "Please enter the topic you want to learn.", variant: "destructive" });
      return;
    }

    setIsStartingCustom(true);
    try {
      const syntheticKbItem: KnowledgeBaseItem = {
        id: `custom_${generateUUID()}`,
        documentName: `${customSubject}: ${customTopic.trim()}`,
        documentContent: `Subject: ${customSubject}. Topic: ${customTopic.trim()}. Educational Level: ${customLevel}. Target Difficulty: ${customDifficulty}. Provide a guided interactive lesson with structured explanation, concept questions, hints, and feedback tailored for Ethiopian students.`,
        summary: `Guided Interactive Lesson on ${customTopic.trim()} (${customSubject})`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const result = await startDynamicTutorSession(syntheticKbItem);
      if ('error' in result) {
        toast({ title: "Lesson Initialization Error", description: result.error, variant: "destructive" });
      } else {
        setActiveDynamicTutorSession(result);
        toast({ title: "Lesson Started!", description: `Guided tutor ready for "${customTopic.trim()}".` });
        router.push('/interactive-tutor/session');
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setIsStartingCustom(false);
    }
  };

  const handleStartTutoring = async (itemFromList: KnowledgeBaseItem) => {
    setProcessingItemId(itemFromList.id);
    setActiveDynamicTutorSession(null); 

    const fullKbItem = await getKnowledgeBaseItemById(itemFromList.id);

    if (!fullKbItem) {
        toast({
            title: "Error Starting Tutoring Session",
            description: "Could not retrieve the knowledge base item. Please try again.",
            variant: "destructive",
        });
        setProcessingItemId(null);
        return;
    }
    if (!fullKbItem.summary && !fullKbItem.documentContent && !fullKbItem.mediaDataUri) {
      toast({
        title: "Cannot Start Tutoring",
        description: "The selected item has no text or image content for the tutor.",
        variant: "destructive",
      });
      setProcessingItemId(null);
      return;
    }

    const result = await startDynamicTutorSession({...fullKbItem, documentContent: fullKbItem.summary || fullKbItem.documentContent}); // Updated action call
    setProcessingItemId(null);

    if ('error' in result) {
      toast({
        title: "Error Starting Tutoring Session",
        description: result.error,
        variant: "destructive",
      });
    } else {
      setActiveDynamicTutorSession(result); 
      toast({
        title: "Dynamic Tutoring Session Ready!",
        description: `Starting interactive session for "${fullKbItem.documentName}".`,
      });
      router.push('/interactive-tutor/session');
    }
  };
  
  const getIconForContent = (item: KnowledgeBaseItem) => {
    if (item.mediaDataUri?.startsWith('data:image')) {
      return <ImageIcon className="h-5 w-5 text-accent" />;
    }
    if (item.documentName.toLowerCase().includes('audio') || (item.documentContent || "").toLowerCase().includes('audio recording')) {
      return <Mic className="h-5 w-5 text-accent" />;
    }
    return <FileText className="h-5 w-5 text-accent" />;
  };

  if (isLoading) {
    return (
      <ClientAuthGuard>
        <div className="container mx-auto py-8">
          <h1 className="text-3xl font-bold font-headline mb-8 text-center">Select Content for Dynamic Tutor</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <Card key={i} className="animate-pulse">
                <CardHeader><div className="h-6 bg-muted rounded w-3/4"></div></CardHeader>
                <CardContent><div className="h-4 bg-muted rounded w-1/2 mb-2"></div><div className="h-10 bg-muted rounded w-full"></div></CardContent>
                <CardFooter><div className="h-10 bg-muted rounded w-full"></div></CardFooter>
              </Card>
            ))}
          </div>
        </div>
      </ClientAuthGuard>
    );
  }

  return (
    <ClientAuthGuard>
      <div className="container mx-auto py-8 max-w-5xl">
        <Card className="mb-8 shadow-sm border">
          <CardHeader className="text-center">
            <Sparkles className="mx-auto h-12 w-12 text-primary mb-2" />
            <CardTitle className="text-3xl font-bold font-headline">Interactive AI Tutor</CardTitle>
            <CardDescription className="text-base text-muted-foreground mt-1">
              Select a custom academic topic or choose from your saved study summaries for a structured, conversational lesson.
            </CardDescription>
          </CardHeader>
        </Card>

        <Tabs defaultValue="custom" className="space-y-6">
          <TabsList className="bg-muted/70 p-1 rounded-xl">
            <TabsTrigger value="custom" className="rounded-lg text-xs font-semibold px-4">
              <GraduationCap className="w-3.5 h-3.5 mr-1.5" /> Start Guided Lesson
            </TabsTrigger>
            <TabsTrigger value="kb" className="rounded-lg text-xs font-semibold px-4">
              <BookOpen className="w-3.5 h-3.5 mr-1.5" /> From Knowledge Base ({kbItems.length})
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Custom Subject & Topic (Workflow 1-5) */}
          <TabsContent value="custom">
            <Card className="shadow-sm border">
              <form onSubmit={handleStartCustomTopic}>
                <CardHeader>
                  <CardTitle className="text-xl font-headline font-bold">Customize Your Lesson</CardTitle>
                  <CardDescription className="text-xs">
                    Configure your subject, topic, and difficulty to begin interactive teaching scenes and adaptive practice questions.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Subject</Label>
                      <Select value={customSubject} onValueChange={setCustomSubject}>
                        <SelectTrigger className="h-10 text-xs">
                          <SelectValue placeholder="Select subject" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Biology">Biology & Life Sciences</SelectItem>
                          <SelectItem value="Physics">Physics & Mechanics</SelectItem>
                          <SelectItem value="Chemistry">Chemistry & Organic Compounds</SelectItem>
                          <SelectItem value="Mathematics">Mathematics & Calculus</SelectItem>
                          <SelectItem value="History">Ethiopian & World History</SelectItem>
                          <SelectItem value="Computer Science">Computer Science & Programming</SelectItem>
                          <SelectItem value="Geography">Geography & Earth Sciences</SelectItem>
                          <SelectItem value="Economics">Economics & Business</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Educational Level</Label>
                      <Select value={customLevel} onValueChange={setCustomLevel}>
                        <SelectTrigger className="h-10 text-xs">
                          <SelectValue placeholder="Educational level" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="grade_9_10">High School (Grade 9-10)</SelectItem>
                          <SelectItem value="high_school_senior">National Exam Prep (Grade 11-12)</SelectItem>
                          <SelectItem value="university_undergrad">University Undergraduate</SelectItem>
                          <SelectItem value="advanced">Advanced Scholar</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Learning Topic</Label>
                    <Input
                      placeholder="e.g. Cellular Respiration, Laws of Thermodynamics, Integration by Parts"
                      value={customTopic}
                      onChange={(e) => setCustomTopic(e.target.value)}
                      className="h-10 text-sm"
                      disabled={isStartingCustom}
                      autoFocus
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Difficulty</Label>
                    <Select value={customDifficulty} onValueChange={setCustomDifficulty}>
                      <SelectTrigger className="h-10 text-xs">
                        <SelectValue placeholder="Difficulty" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">Beginner (Foundations & Intuition)</SelectItem>
                        <SelectItem value="intermediate">Intermediate (Standard Curriculum)</SelectItem>
                        <SelectItem value="advanced">Advanced (Exam Problems & Rigor)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
                <CardFooter className="pt-2 border-t flex justify-end">
                  <Button
                    type="submit"
                    disabled={isStartingCustom || !customTopic.trim()}
                    className="bg-primary text-primary-foreground font-semibold px-6 shadow-sm"
                  >
                    {isStartingCustom ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Preparing Lesson...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 mr-2" /> Start Guided Interactive Lesson
                      </>
                    )}
                  </Button>
                </CardFooter>
              </form>
            </Card>
          </TabsContent>

          {/* TAB 2: From Knowledge Base */}
          <TabsContent value="kb">
            {kbItems.length === 0 ? (
              <Card className="text-center py-10 shadow-sm border">
                <CardHeader>
                  <AlertTriangle className="mx-auto h-12 w-12 text-muted-foreground mb-2" />
                  <CardTitle className="text-base font-bold">Knowledge Base is Empty</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground mb-4">
                    Add summaries or notes to your knowledge base to teach from saved documents, or use the Guided Lesson tab.
                  </p>
                  <Button asChild size="sm">
                    <Link href="/knowledge-base/new">Add Document Summary</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <ScrollArea className="h-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {kbItems.map((item) => (
                    <Card key={item.id} className="flex flex-col shadow-sm hover:shadow-md transition-shadow">
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <CardTitle className="text-base font-headline font-bold line-clamp-1">{item.documentName}</CardTitle>
                          {getIconForContent(item)}
                        </div>
                        <CardDescription className="text-[10px]">
                          Added: {format(new Date(item.createdAt), "PPp")}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex-grow">
                        <p className="text-xs text-muted-foreground line-clamp-3">{item.summary}</p>
                      </CardContent>
                      <CardFooter className="pt-2 border-t">
                        <Button 
                          onClick={() => handleStartTutoring(item)} 
                          size="sm"
                          className="w-full text-xs font-semibold bg-primary text-primary-foreground"
                          disabled={processingItemId === item.id}
                        >
                          {processingItemId === item.id ? (
                            <>
                              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Preparing...
                            </>
                          ) : (
                            "Start Tutoring Session" 
                          )}
                        </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </ClientAuthGuard>
  );
}